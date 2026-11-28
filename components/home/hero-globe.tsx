"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowRightIcon } from "lucide-react";
import { ShortAge } from "@/components/home/short-age";
import { COUNTRY_COORDINATES } from "@/lib/country-coordinates";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import { JOB_CATEGORIES, type JobCategory } from "@/lib/jobs";
import { countryForTimeZone } from "@/lib/time-zone-country";
import { KIND, countryLocator, createDotGlobe, loadLand, project, toVector, unproject, type GlobeColors, type LandData } from "./dot-globe";

export type GlobeRole = { key: string; href: string; title: string; company: string; domain: string | null; country: string; postedAt: string | null };

type Props = {
  /** Countries with open roles: their slug, total and counts by kind of work. */
  countries: HomeData["finder"]["countries"];
  /** The newest roles that name a country, newest first. */
  roles: GlobeRole[];
};

// Light translucent purple for land, solid purple where roles are open, bright purple under the pointer, sunrise for "you".
const COLORS: Record<"dark" | "light", GlobeColors> = {
  dark: { land: [0.74, 0.68, 1, 0.34], jobs: [0.55, 0.36, 1, 1], hover: [0.84, 0.72, 1, 1], home: [1, 0.76, 0.26, 1] },
  light: { land: [0.55, 0.42, 0.95, 0.3], jobs: [0.38, 0.16, 0.82, 1], hover: [0.62, 0.4, 1, 1], home: [0.97, 0.66, 0.1, 1] },
};

/** Seen from slightly below, so the northern countries, where most roles are, ride high. */
const REST_TILT = -0.32;
const TILT_RANGE: [number, number] = [-1.05, 0.55];
/** The slow turn, in radians a second. */
const TURN_SPEED = 0.12;
/** How far the cards float above the surface, as a fraction of the radius. */
const LIFT = 0.04;

const noop = () => () => {};
const deviceZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** The globe's turn (phi) that brings a longitude to the front. */
const facing = (longitude: number) => Math.PI - ((longitude * Math.PI) / 180 - Math.PI / 2);
const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/**
 * A solid card standing on the globe: a front, a back and four edges, so it
 * reads as an object as the globe turns it. Its size is fixed so the edges meet.
 */
function Card3D({
  href,
  width,
  height,
  front,
  back,
  tone = "role",
  hideOnPhones = false,
  place,
}: {
  href: string;
  width: number;
  height: number;
  front: ReactNode;
  back: ReactNode;
  tone?: "role" | "home" | "country";
  hideOnPhones?: boolean;
  place: (node: HTMLElement | null) => void;
}) {
  return (
    <Link
      href={href}
      ref={place}
      tabIndex={-1}
      className={`globe-card globe-card-${tone}${hideOnPhones ? " max-sm:hidden" : ""}`}
      style={{ width, height }}
    >
      <span className="globe-card-face globe-card-front">{front}</span>
      <span className="globe-card-face globe-card-back">{back}</span>
      <span className="globe-card-edge globe-card-top" />
      <span className="globe-card-edge globe-card-bottom" />
      <span className="globe-card-edge globe-card-left" />
      <span className="globe-card-edge globe-card-right" />
    </Link>
  );
}

/**
 * The world as a rising sun: Earth's real land as dots on a globe at the
 * hero's lower edge. Countries with open roles are solid purple, the
 * visitor's own is lit in sunrise yellow, and the newest roles stand on the
 * countries they name. Hovering stops the turn and lights a country with what
 * it offers; click a country for its jobs, or drag to spin and tilt.
 */
export function HeroGlobe({ countries, roles }: Props) {
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const hoverCard = useRef<HTMLElement | null>(null);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "light" ? "light" : "dark";
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const home = useSyncExternalStore(noop, () => countryForTimeZone(deviceZone()), () => null);
  const [land, setLand] = useState<LandData | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const byName = useMemo(() => new Map(countries.map((country) => [country.name, country])), [countries]);
  const homeData = home ? byName.get(home) : undefined;

  // Up to four roles from countries far enough apart that their cards don't overlap.
  const pinned = useMemo(() => {
    const taken: [number, number][] = home && COUNTRY_COORDINATES[home] ? [COUNTRY_COORDINATES[home]] : [];
    const chosen: GlobeRole[] = [];
    for (const role of roles) {
      const at = COUNTRY_COORDINATES[role.country];
      if (!at || taken.some(([lat, lng]) => Math.hypot(lat - at[0], lng - at[1]) < 28)) continue;
      taken.push(at);
      chosen.push(role);
      if (chosen.length === 4) break;
    }
    return chosen;
  }, [roles, home]);

  // Where each standing card is on the sphere: the visitor's country first (when shown), then the roles.
  const anchors = useMemo(
    () => [
      ...(homeData && home && COUNTRY_COORDINATES[home] ? [toVector(...COUNTRY_COORDINATES[home])] : []),
      ...pinned.map((role) => toVector(...COUNTRY_COORDINATES[role.country])),
    ],
    [home, homeData, pinned],
  );

  useEffect(() => {
    let cancelled = false;
    loadLand()
      .then((data) => !cancelled && setLand(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Shared with the drawing loop without restarting it.
  const live = useRef({ hovered: null as number | null, navigate: (href: string) => router.push(href) });
  useEffect(() => {
    live.current.navigate = (href: string) => router.push(href);
  }, [router]);

  const hoverInfo = useMemo(() => {
    if (hovered === null || !land) return null;
    const name = land.countries[hovered].name;
    const data = byName.get(name);
    const top = data
      ? (Object.entries(data.categories) as [JobCategory, number][])
          .filter(([key]) => key !== "other")
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
      : [];
    return { name, data, top };
  }, [hovered, land, byName]);

  useEffect(() => {
    const element = host.current;
    if (!element || !land) return;
    const state = live.current;
    let frame = 0;
    let visible = true;
    const homeIndex = home ? land.countries.findIndex((country) => country.name === home) : -1;
    const withJobs = new Set(land.countries.flatMap((country, index) => (byName.has(country.name) ? [index] : [])));
    const locate = countryLocator(land);

    const kinds = new Float32Array(land.owners.length);
    const paint = (hover: number | null) => {
      for (let i = 0; i < kinds.length; i++) {
        const owner = land.owners[i];
        kinds[i] = owner === homeIndex ? KIND.home : owner === hover ? KIND.hover : withJobs.has(owner) ? KIND.jobs : KIND.land;
      }
    };
    paint(null);

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    // Touch keeps vertical scrolling for the page; a mouse or pen can tilt as well as spin.
    canvas.className = "block size-full cursor-grab touch-pan-y";
    element.append(canvas);
    const globe = createDotGlobe(canvas, land, kinds, COLORS[theme]);
    if (!globe) {
      canvas.remove();
      return;
    }
    let width = element.clientWidth;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    globe.resize(width, ratio);
    element.dataset.ready = "true";

    const start = (home ? COUNTRY_COORDINATES[home]?.[1] : undefined) ?? 10;
    let phi = facing(start) - 0.5;
    let theta = REST_TILT;
    let spin = 0;
    let tip = 0;
    let drag: { x: number; y: number; moved: number; tilts: boolean } | null = null;
    let lastTouched = 0;
    let pointerInside = false;
    let hoverAnchor: number[] | null = null;

    const setHover = (index: number | null) => {
      if (state.hovered === index) return;
      state.hovered = index;
      paint(index);
      globe.setKinds(kinds);
      hoverAnchor = index === null ? null : toVector(...(COUNTRY_COORDINATES[land.countries[index].name] ?? land.countries[index].center));
      canvas.style.cursor = drag ? "grabbing" : index !== null && withJobs.has(index) ? "pointer" : "grab";
      setHovered(index);
    };

    // A card stands on its point: turned by the surface's facing, slanted back a little, and fading out past the
    // horizon, where its edge and then its back come round.
    const stand = (card: HTMLElement | null, point: number[] | null) => {
      if (!card) return;
      if (!point) {
        card.style.visibility = "hidden";
        return;
      }
      const spot = project(point, phi, theta, LIFT);
      const shown = clamp((spot.nz + 0.32) / 0.4, 0, 1);
      if (shown === 0) {
        card.style.visibility = "hidden";
        return;
      }
      const yaw = Math.atan2(spot.nx, spot.nz);
      const pitch = Math.asin(clamp(spot.ny, -1, 1)) * 0.5;
      const scale = 0.8 + 0.2 * Math.max(0, spot.nz);
      card.style.visibility = "visible";
      // Faded on its faces: opacity on the card itself would flatten it, losing its back and edges.
      card.style.setProperty("--shown", String(shown));
      card.style.pointerEvents = shown > 0.7 ? "auto" : "none";
      card.style.transform = `translate3d(${spot.x * width}px, ${spot.y * width}px, 0) rotateY(${yaw}rad) rotateX(${pitch}rad) scale(${scale}) translate(-50%, -100%)`;
    };

    let last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      if (!drag) {
        spin *= 0.94;
        tip *= 0.9;
        // The pointer resting on the globe holds it still.
        phi += (reduced || pointerInside ? 0 : TURN_SPEED * elapsed) + spin;
        theta = clamp(theta + tip, ...TILT_RANGE);
        if (now - lastTouched > 2500 && !pointerInside) theta += (REST_TILT - theta) * 0.025;
      }
      globe.render(phi, theta);
      anchors.forEach((point, index) => stand(cards.current[index], point));
      stand(hoverCard.current, hoverAnchor);
    };

    const fraction = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height] as const;
    };
    const countryAt = (event: PointerEvent) => {
      const spot = unproject(...fraction(event), phi, theta);
      return spot ? locate(...spot) : null;
    };

    const onDown = (event: PointerEvent) => {
      drag = { x: event.clientX, y: event.clientY, moved: 0, tilts: event.pointerType !== "touch" };
      spin = tip = 0;
      canvas.style.cursor = "grabbing";
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // An unusual pointer: dragging still works, it just stops at the canvas edge.
      }
    };
    const onMove = (event: PointerEvent) => {
      if (!drag) {
        if (event.pointerType !== "touch") setHover(countryAt(event));
        return;
      }
      const dx = (event.clientX - drag.x) / 240;
      const dy = drag.tilts ? (event.clientY - drag.y) / 240 : 0;
      drag.moved += Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y);
      drag.x = event.clientX;
      drag.y = event.clientY;
      phi += dx;
      theta = clamp(theta + dy, ...TILT_RANGE);
      spin = dx * 0.35;
      tip = dy * 0.35;
      lastTouched = performance.now();
    };
    const onUp = (event: PointerEvent) => {
      const tapped = drag !== null && drag.moved < 6;
      drag = null;
      lastTouched = performance.now();
      if (!tapped) {
        canvas.style.cursor = "grab";
        return;
      }
      const country = countryAt(event);
      if (event.pointerType === "touch") {
        // No hover on touch: a tap shows the country's card, which opens it.
        setHover(country === state.hovered ? null : country);
        return;
      }
      if (country !== null && withJobs.has(country)) {
        const data = byName.get(land.countries[country].name);
        if (data) state.navigate(`/jobs?country=${data.slug}`);
      }
      canvas.style.cursor = country !== null && withJobs.has(country) ? "pointer" : "grab";
    };
    const onCancel = () => {
      drag = null;
    };
    const container = element.closest<HTMLElement>("[data-globe]");
    const onEnter = () => {
      pointerInside = true;
    };
    const onLeave = () => {
      pointerInside = false;
      lastTouched = performance.now();
      setHover(null);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    container?.addEventListener("pointerenter", onEnter);
    container?.addEventListener("pointerleave", onLeave);

    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    seen.observe(element);
    const resized = new ResizeObserver(() => {
      if (Math.abs(element.clientWidth - width) < 4) return;
      width = element.clientWidth;
      globe.resize(width, ratio);
    });
    resized.observe(element);
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      container?.removeEventListener("pointerenter", onEnter);
      container?.removeEventListener("pointerleave", onLeave);
      globe.destroy();
      canvas.remove();
      delete element.dataset.ready;
      state.hovered = null;
    };
  }, [land, anchors, home, theme, reduced, byName]);

  const size = "absolute top-0 left-1/2 aspect-square w-[max(100%,30rem)] max-w-[90rem] -translate-x-1/2";

  return (
    <div
      data-globe
      className="relative mx-auto -mt-6 h-[clamp(16rem,40vw,32rem)] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:-mt-16"
    >
      {/* The horizon's light, behind the globe. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[12%] left-1/2 aspect-square w-[min(110%,78rem)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-primary)_20%,transparent),transparent_72%)]"
      />
      <div className={size}>
        {/* The planet itself, under the dots: a dark (or pale) body with the sunrise along its rim. */}
        <div aria-hidden className="globe-body absolute inset-[10%] rounded-full" />
        <div ref={host} className="absolute inset-0 opacity-0 transition-opacity duration-700 data-[ready]:opacity-100" />
      </div>

      {/* Cards standing on the globe, in its 3D space: placed every frame by the effect above. */}
      <div aria-hidden className={`${size} pointer-events-none [perspective-origin:50%_50%] [perspective:1500px]`}>
        {homeData && home && COUNTRY_COORDINATES[home] && (
          <Card3D
            tone="home"
            href={`/jobs?country=${homeData.slug}`}
            width={236}
            height={40}
            place={(node) => {
              cards.current[0] = node;
            }}
            front={
              <>
                <span className="size-2 shrink-0 rounded-full bg-sun" />
                <span className="truncate font-semibold">
                  {formatCount(homeData.total)} roles open to you in {home}
                </span>
              </>
            }
            back={
              <span className="flex w-full items-center justify-between gap-2 font-semibold">
                See them all <ArrowRightIcon className="size-3.5" />
              </span>
            }
          />
        )}
        {pinned.map((role, order) => {
          const index = (homeData ? 1 : 0) + order;
          return (
            <Card3D
              key={role.key}
              href={role.href}
              width={252}
              height={50}
              hideOnPhones
              place={(node) => {
                cards.current[index] = node;
              }}
              front={
                <>
                  {role.domain && (
                    // eslint-disable-next-line @next/next/no-img-element -- tiny proxied favicons
                    <img src={`/logo/${role.domain}`} alt="" width={22} height={22} className="size-[22px] shrink-0 rounded-md bg-white object-contain p-0.5" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-foreground">{role.title}</span>
                    <span className="block truncate text-muted-foreground">
                      {role.company} · {role.country} · <ShortAge iso={role.postedAt} />
                    </span>
                  </span>
                </>
              }
              back={
                <span className="flex w-full items-center justify-between gap-2 font-semibold">
                  <span className="truncate">Open the role at {role.company}</span>
                  <ArrowRightIcon className="size-3.5 shrink-0" />
                </span>
              }
            />
          );
        })}
        {hoverInfo && (
          <Card3D
            tone="country"
            href={hoverInfo.data ? `/jobs?country=${hoverInfo.data.slug}` : "/jobs?where=anywhere"}
            width={268}
            height={hoverInfo.data ? 74 : 56}
            place={(node) => {
              hoverCard.current = node;
            }}
            front={
              <span className="min-w-0 px-1">
                <span className="block truncate text-sm font-bold text-foreground">{hoverInfo.name}</span>
                {hoverInfo.data ? (
                  <>
                    <span className="block truncate">
                      <span className="font-semibold text-foreground">{formatCount(hoverInfo.data.total)}</span> roles open to people there
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {hoverInfo.top.map(([key, count]) => `${JOB_CATEGORIES[key]} ${formatCount(count)}`).join(" · ")}
                    </span>
                  </>
                ) : (
                  <span className="block truncate text-muted-foreground">No roles name it yet. See ones open anywhere.</span>
                )}
              </span>
            }
            back={
              <span className="flex w-full items-center justify-between gap-2 font-semibold">
                {hoverInfo.data ? `See roles in ${hoverInfo.name}` : "Roles open anywhere"} <ArrowRightIcon className="size-3.5" />
              </span>
            }
          />
        )}
      </div>

      {/* The same roles for keyboards and screen readers, which can't chase a turning globe. */}
      <ul className="sr-only" aria-label="Newest roles">
        {roles.slice(0, 5).map((role) => (
          <li key={role.key}>
            <Link href={role.href}>
              {role.title} at {role.company}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
