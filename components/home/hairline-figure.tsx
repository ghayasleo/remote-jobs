"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/*
 * The site's Hairline figures (the home page's tiles, and the sun in the
 * footer's wordmark): isometric line drawings that answer the pointer, drawn by the Hairline kernel (public/hairline/kernel.js, copied
 * unchanged) from one figure file each (public/hairline/<name>.js). The kernel
 * loads as a plain script and defines `HL`; each figure loads as a module and
 * hands itself to `window.hairline`, which this file defines. Nothing loads
 * until a figure comes near the viewport.
 */

type FigureName = "card-file" | "relief" | "pigeonholes" | "sunrise";
type Read = { textContent: string };
type Handle = { set(value: number): void; destroy(): void; focus?(place: Place | null): void };
/** [longitude, latitude] */
export type Place = [number, number];
/** A window onto the 400 × 320 frame, in its own units: [x, y, width, height]. */
export type Crop = [number, number, number, number];
type Figure = {
  name: string;
  range: [number, number, number];
  mount(env: { stage: HTMLElement; svg: SVGSVGElement; read: Read }, value: number): Handle;
};
type Kernel = {
  inject(root: Document): void;
  mk(tag: "svg", attrs: Record<string, string>, parent: Element): SVGSVGElement;
};

declare global {
  interface Window {
    HL?: Kernel;
    hairline?: (figure: Figure) => void;
  }
}

const figures = new Map<string, Figure>();
const waiting = new Map<string, ((figure: Figure) => void)[]>();
let kernel: Promise<void> | null = null;

function addScript(src: string, module: boolean) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    if (module) script.type = "module";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(script);
  });
}

function loadKernel() {
  kernel ??= (() => {
    window.hairline = (figure) => {
      figures.set(figure.name, figure);
      for (const resolve of waiting.get(figure.name) ?? []) resolve(figure);
      waiting.delete(figure.name);
    };
    return addScript("/hairline/kernel.js", false);
  })();
  return kernel;
}

async function loadFigure(name: FigureName): Promise<Figure> {
  await loadKernel();
  const ready = figures.get(name);
  if (ready) return ready;
  return new Promise((resolve, reject) => {
    const queue = waiting.get(name);
    if (queue) return void queue.push(resolve);
    waiting.set(name, [resolve]);
    addScript(`/hairline/${name}.js`, true).catch(reject);
  });
}

// The site's names for the pigeonholes' regions (lib/jobs.ts JOB_REGIONS), for the jobs filter.
const REGION_SLUGS: Record<string, string> = {
  anywhere: "anywhere",
  "us & canada": "us-canada",
  "latin america": "latin-america",
  europe: "europe",
  "middle east & africa": "middle-east-africa",
  "asia pacific": "asia-pacific",
};

/** Where a click on the figure goes, given what is under the pointer ("" at rest). */
function target(name: FigureName, said: string) {
  if (name === "card-file") return "/dashboard/jobs";
  if (name === "sunrise") return "/";
  if (name === "pigeonholes") return REGION_SLUGS[said] ? `/jobs?where=${REGION_SLUGS[said]}` : "/jobs";
  return "/remote/in";
}

/**
 * One figure, at its 5:4 frame, or the part of it that `crop` names (the frame
 * is mostly margin, so a wide figure crops to its drawing). What is under the
 * pointer shows in its top corner, in the figure's own words. `focus` points a
 * figure that takes it (the relief) at a place, as the pointer would. The figure
 * is a pointer toy that repeats its card's link, so it is hidden from screen
 * readers and skipped by Tab.
 */
export function HairlineFigure({
  name,
  className,
  crop,
  focus = null,
}: {
  name: FigureName;
  className?: string;
  crop?: Crop;
  focus?: Place | null;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const mounted = useRef<Handle | null>(null);
  const place = useRef(focus);
  const [said, setSaid] = useState("");

  useEffect(() => {
    place.current = focus;
    mounted.current?.focus?.(focus);
  }, [focus]);

  useEffect(() => {
    const element = stage.current;
    if (!element || !("IntersectionObserver" in window)) return;
    let handle: Handle | null = null;
    let svg: SVGSVGElement | null = null;
    let gone = false;

    const start = () =>
      loadFigure(name)
        .then((figure) => {
          if (gone || !window.HL) return;
          window.HL.inject(document);
          svg = window.HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, element);
          let text = "rest";
          const read: Read = {
            get textContent() {
              return text;
            },
            set textContent(value) {
              text = value == null ? "" : String(value);
              setSaid(text === "rest" ? "" : text);
            },
          };
          handle = figure.mount({ stage: element, svg, read }, figure.range[1]);
          mounted.current = handle;
          if (place.current) handle.focus?.(place.current);
        })
        // A figure is decoration: if it can't load, its frame stays empty.
        .catch(() => {});

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        start();
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);

    return () => {
      gone = true;
      observer.disconnect();
      mounted.current = null;
      handle?.destroy();
      svg?.remove();
    };
  }, [name]);

  // Cropped, the stage keeps its 5:4 frame and is scaled and shifted so the window fills the box.
  // Inline, because the kernel's own (unlayered) styles outrank Tailwind's layers.
  const [x, y, width, height] = crop ?? [0, 0, 400, 320];
  const box: CSSProperties = { aspectRatio: `${width} / ${height}` };
  const frame: CSSProperties = {
    position: "absolute",
    width: `${(400 / width) * 100}%`,
    left: `${(-x / width) * 100}%`,
    top: `${(-y / height) * 100}%`,
  };

  return (
    <Link
      href={target(name, said)}
      prefetch={false}
      tabIndex={-1}
      aria-hidden
      style={box}
      className={cn("home-figure relative z-10 block overflow-hidden", className)}
    >
      <div ref={stage} data-hairline={name} style={frame} className="aspect-[5/4]" />
      <span className="pointer-events-none absolute top-1 left-1 font-mono text-xs leading-normal font-normal tracking-normal text-muted-foreground">{said}</span>
    </Link>
  );
}
