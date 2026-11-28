"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import type { COBEOptions, Globe } from "cobe";
import { ShortAge } from "@/components/home/short-age";
import { COUNTRY_COORDINATES } from "@/lib/country-coordinates";
import { formatCount } from "@/lib/faq";
import { countryForTimeZone } from "@/lib/time-zone-country";

export type GlobeRole = { key: string; href: string; title: string; company: string; domain: string | null; country: string; postedAt: string | null };

type Props = {
  /** Countries with open roles, and how many each. */
  countries: { name: string; total: number }[];
  /** The newest roles that name a country, newest first. */
  roles: GlobeRole[];
};

// The theme's colours, in the 0–1 RGB cobe takes.
const THEMES = {
  dark: { dark: 1, baseColor: [0.32, 0.29, 0.42], markerColor: [0.68, 0.58, 1], glowColor: [0.62, 0.46, 0.3], mapBrightness: 5.5, opacity: 0.92 },
  light: { dark: 0, baseColor: [1, 1, 1], markerColor: [0.47, 0.25, 0.93], glowColor: [1, 0.86, 0.62], mapBrightness: 2.4, opacity: 0.95 },
} as const;
const SUNRISE: [number, number, number] = [1, 0.74, 0.22];

const noop = () => () => {};
const deviceZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
};

/** Pins an element to a cobe point: placed by its anchor, shown only while the point faces the viewer. */
const pinnedTo = (id: string) =>
  ({ positionAnchor: `--cobe-${id}`, visibility: `var(--cobe-visible-${id}, hidden)`, opacity: `var(--cobe-visible-${id}, 0)` }) as unknown as CSSProperties;

/** The globe's turn (phi) that brings a longitude to the front. */
const facing = (longitude: number) => Math.PI - ((longitude * Math.PI) / 180 - Math.PI / 2);

/**
 * The world as a rising sun: a dotted globe at the hero's lower edge, with a
 * dot on every country that has open roles (bigger where there are more), the
 * visitor's own country in sunrise yellow, and the newest roles pinned to the
 * countries they name. It turns slowly; drag to spin it.
 */
export function HeroGlobe({ countries, roles }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "light" ? "light" : "dark";
  const home = useSyncExternalStore(noop, () => countryForTimeZone(deviceZone()), () => null);
  const homeCount = countries.find((country) => country.name === home)?.total ?? 0;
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

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let globe: Globe | null = null;
    let frame = 0;
    let visible = true;
    let cancelled = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = (home ? COUNTRY_COORDINATES[home]?.[1] : undefined) ?? 10;
    let phi = facing(start) - 0.5;
    let velocity = 0;
    let dragFrom: number | null = null;

    const max = Math.max(1, ...countries.map((country) => country.total));
    const markers: COBEOptions["markers"] = [
      ...countries.flatMap((country) => {
        const location = COUNTRY_COORDINATES[country.name];
        if (!location || country.name === home) return [];
        return [{ location, size: 0.006 + 0.02 * Math.sqrt(country.total / max) }];
      }),
      ...(home && COUNTRY_COORDINATES[home] ? [{ location: COUNTRY_COORDINATES[home], size: 0.045, color: SUNRISE, id: "home" }] : []),
      ...pinned.map((role, index) => ({ location: COUNTRY_COORDINATES[role.country], size: 0, id: `role-${index}` })),
    ];

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "block size-full cursor-grab active:cursor-grabbing touch-pan-y";
    element.append(canvas);

    const build = async () => {
      const { default: createGlobe } = await import("cobe");
      if (cancelled) return;
      const width = element.clientWidth;
      globe?.destroy();
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
        width,
        height: width,
        phi,
        // Seen from slightly below, so the northern countries, where most roles name, ride high.
        theta: -0.32,
        diffuse: 1.15,
        mapSamples: 20000,
        mapBaseBrightness: 0.04,
        scale: 1,
        markerElevation: 0.01,
        markers,
        ...THEMES[theme],
        baseColor: [...THEMES[theme].baseColor],
        markerColor: [...THEMES[theme].markerColor],
        glowColor: [...THEMES[theme].glowColor],
      });
      canvas.style.width = canvas.style.height = `${width}px`;
      element.dataset.ready = "true";
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!globe || !visible) return;
      if (dragFrom === null) {
        velocity *= 0.94;
        phi += (reduced ? 0 : 0.0018) + velocity;
      }
      globe.update({ phi });
    };

    const onDown = (event: PointerEvent) => {
      dragFrom = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (dragFrom === null) return;
      const delta = (event.clientX - dragFrom) / 220;
      dragFrom = event.clientX;
      phi += delta;
      velocity = delta * 0.35;
    };
    const onUp = () => {
      dragFrom = null;
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    seen.observe(element);
    let lastWidth = element.clientWidth;
    const resized = new ResizeObserver(() => {
      if (Math.abs(element.clientWidth - lastWidth) < 24) return;
      lastWidth = element.clientWidth;
      void build();
    });
    resized.observe(element);

    void build().then(() => {
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      globe?.destroy();
      // cobe wraps the canvas in its own element; remove whatever it left behind.
      element.replaceChildren();
      delete element.dataset.ready;
    };
  }, [countries, pinned, home, theme]);

  return (
    <div className="relative mx-auto -mt-6 h-[clamp(16rem,40vw,32rem)] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:-mt-16">
      {/* The horizon's light, behind the globe. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[12%] left-1/2 aspect-square w-[min(110%,78rem)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-primary)_22%,transparent),transparent_72%)] dark:bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-primary)_30%,transparent),transparent_72%)]"
      />
      <div
        ref={host}
        className="globe-host absolute top-0 left-1/2 aspect-square w-[max(100%,30rem)] max-w-[90rem] -translate-x-1/2 opacity-0 transition-opacity duration-1000 data-[ready]:opacity-100"
      />

      {/* Labels pinned to the globe (CSS anchor positioning); hidden where a browser can't place them. */}
      {home && homeCount > 0 && (
        <span className="globe-label globe-label-home" style={pinnedTo("home")} aria-hidden>
          <span className="size-1.5 rounded-full bg-sun" />
          {formatCount(homeCount)} roles open to you in {home}
        </span>
      )}
      {pinned.map((role, index) => (
        <Link
          key={role.key}
          href={role.href}
          tabIndex={-1}
          aria-hidden
          className="globe-label globe-label-role max-sm:hidden"
          style={pinnedTo(`role-${index}`)}
        >
          {role.domain && (
            // eslint-disable-next-line @next/next/no-img-element -- tiny proxied favicons
            <img src={`/logo/${role.domain}`} alt="" width={20} height={20} className="size-5 shrink-0 rounded-md bg-white object-contain p-0.5" />
          )}
          <span className="min-w-0">
            <span className="block max-w-[15rem] truncate font-semibold text-foreground">{role.title}</span>
            <span className="block truncate text-muted-foreground">
              {role.company} · <ShortAge iso={role.postedAt} />
            </span>
          </span>
        </Link>
      ))}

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
