"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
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

/** Seen from slightly below, so the northern countries, where most roles are, ride high. */
const REST_TILT = -0.32;
const TILT_RANGE: [number, number] = [-1.05, 0.55];
/** How far the cards float above the surface, in globe radii (cobe's sphere has radius 0.8). */
const LIFT = 0.035;
/** The slow turn, in radians a second. */
const TURN_SPEED = 0.12;
/** How much of the surface's slant the cards take: enough to read as lying on the globe, never edge-on. */
const SLANT = 0.6;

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

/** A latitude and longitude as a point on cobe's unit sphere (its own convention). */
function toVector([latitude, longitude]: [number, number]): [number, number, number] {
  const lat = (latitude * Math.PI) / 180;
  const lng = (longitude * Math.PI) / 180 - Math.PI;
  const ring = Math.cos(lat);
  return [-ring * Math.cos(lng), Math.sin(lat), ring * Math.sin(lng)];
}

/**
 * Where a point lands on the canvas for a given turn and tilt, matching cobe's
 * orthographic projection: x and y as fractions of the canvas, and the
 * surface's facing as a unit normal (nz is 1 facing the viewer, 0 at the horizon).
 */
function project(point: [number, number, number], phi: number, theta: number) {
  const radius = 0.8 + LIFT;
  const [x, y, z] = point.map((value) => value * radius);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const across = cp * x + sp * z;
  const up = sp * st * x + ct * y - cp * st * z;
  const depth = -sp * ct * x + st * y + cp * ct * z;
  return { x: (across + 1) / 2, y: (1 - up) / 2, nx: across / radius, ny: up / radius, nz: depth / radius };
}

/**
 * The world as a rising sun: a dotted globe at the hero's lower edge, with a
 * dot on every country that has open roles (bigger where there are more), the
 * visitor's own country in sunrise yellow, and the newest roles pinned to the
 * countries they name, lying on the surface as the globe turns. Drag it any way.
 */
export function HeroGlobe({ countries, roles }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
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

  // Every card's place on the sphere, in render order: the visitor's country first (when shown), then the roles.
  const anchors = useMemo(
    () => [
      ...(home && homeCount > 0 && COUNTRY_COORDINATES[home] ? [toVector(COUNTRY_COORDINATES[home])] : []),
      ...pinned.map((role) => toVector(COUNTRY_COORDINATES[role.country])),
    ],
    [home, homeCount, pinned],
  );

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let globe: Globe | null = null;
    let frame = 0;
    let visible = true;
    let cancelled = false;
    let width = element.clientWidth;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = (home ? COUNTRY_COORDINATES[home]?.[1] : undefined) ?? 10;
    let phi = facing(start) - 0.5;
    let theta = REST_TILT;
    let spin = 0;
    let tip = 0;
    let drag: { x: number; y: number; vertical: boolean } | null = null;
    let lastTouched = 0;

    const max = Math.max(1, ...countries.map((country) => country.total));
    const markers: COBEOptions["markers"] = [
      ...countries.flatMap((country) => {
        const location = COUNTRY_COORDINATES[country.name];
        if (!location || country.name === home) return [];
        return [{ location, size: 0.006 + 0.02 * Math.sqrt(country.total / max) }];
      }),
      ...(home && COUNTRY_COORDINATES[home] ? [{ location: COUNTRY_COORDINATES[home], size: 0.045, color: SUNRISE }] : []),
    ];

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    // Touch keeps vertical scrolling for the page; a mouse or pen can tilt as well as spin.
    canvas.className = "block size-full cursor-grab touch-pan-y active:cursor-grabbing";
    element.append(canvas);

    const build = async () => {
      const { default: createGlobe } = await import("cobe");
      if (cancelled) return;
      width = element.clientWidth;
      globe?.destroy();
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
        width,
        height: width,
        phi,
        theta,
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

    // The cards lie on the surface: placed at their point, turned to its facing, smaller and fainter towards the horizon.
    const placeLabels = () => {
      anchors.forEach((point, index) => {
        const label = labels.current[index];
        if (!label) return;
        const spot = project(point, phi, theta);
        const shown = clamp((spot.nz - 0.18) / 0.25, 0, 1);
        if (shown === 0) {
          label.style.visibility = "hidden";
          return;
        }
        const yaw = Math.atan2(spot.nx, spot.nz) * SLANT;
        const pitch = Math.asin(clamp(spot.ny, -1, 1)) * SLANT;
        const scale = 0.78 + 0.22 * spot.nz;
        label.style.visibility = "visible";
        label.style.opacity = String(shown);
        label.style.pointerEvents = shown > 0.6 ? "auto" : "none";
        label.style.transform = `translate3d(${spot.x * width}px, ${spot.y * width}px, 0) rotateY(${yaw}rad) rotateX(${pitch}rad) scale(${scale}) translate(-50%, -100%)`;
      });
    };

    let last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!globe || !visible) return;
      if (!drag) {
        spin *= 0.94;
        tip *= 0.9;
        phi += (reduced ? 0 : TURN_SPEED * elapsed) + spin;
        theta = clamp(theta + tip, ...TILT_RANGE);
        // A while after the last drag, settle back to the resting tilt.
        if (now - lastTouched > 2500) theta += (REST_TILT - theta) * 0.025;
      }
      globe.update({ phi, theta });
      placeLabels();
    };

    const onDown = (event: PointerEvent) => {
      drag = { x: event.clientX, y: event.clientY, vertical: event.pointerType !== "touch" };
      spin = tip = 0;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Keep dragging without capture (an unusual pointer); it just stops at the canvas edge.
      }
    };
    const onMove = (event: PointerEvent) => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) / 240;
      const dy = drag.vertical ? (event.clientY - drag.y) / 240 : 0;
      drag.x = event.clientX;
      drag.y = event.clientY;
      phi += dx;
      theta = clamp(theta + dy, ...TILT_RANGE);
      spin = dx * 0.35;
      tip = dy * 0.35;
      lastTouched = performance.now();
    };
    const onUp = () => {
      drag = null;
      lastTouched = performance.now();
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    seen.observe(element);
    const resized = new ResizeObserver(() => {
      if (Math.abs(element.clientWidth - width) < 24) return;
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
  }, [countries, anchors, home, theme]);

  const size = "absolute top-0 left-1/2 aspect-square w-[max(100%,30rem)] max-w-[90rem] -translate-x-1/2";
  const showHome = Boolean(home && homeCount > 0 && COUNTRY_COORDINATES[home]);

  return (
    <div className="relative mx-auto -mt-6 h-[clamp(16rem,40vw,32rem)] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:-mt-16">
      {/* The horizon's light, behind the globe. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[12%] left-1/2 aspect-square w-[min(110%,78rem)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-primary)_22%,transparent),transparent_72%)] dark:bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-primary)_30%,transparent),transparent_72%)]"
      />
      <div ref={host} className={`${size} opacity-0 transition-opacity duration-1000 data-[ready]:opacity-100`} />

      {/* Cards on the globe, in its 3D space: placed every frame by the effect above. */}
      <div aria-hidden className={`${size} pointer-events-none [perspective-origin:50%_50%] [perspective:1600px]`}>
        {showHome && (
          <span
            ref={(node) => {
              labels.current[0] = node;
            }}
            className="globe-label globe-label-home"
          >
            <span className="size-1.5 rounded-full bg-sun" />
            {formatCount(homeCount)} roles open to you in {home}
          </span>
        )}
        {pinned.map((role, order) => {
          // Same order as the anchors: the visitor's card (when shown) first, then the roles.
          const index = (showHome ? 1 : 0) + order;
          return (
            <Link
              key={role.key}
              href={role.href}
              tabIndex={-1}
              ref={(node) => {
                labels.current[index] = node;
              }}
              className="globe-label globe-label-role max-sm:hidden"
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
          );
        })}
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
