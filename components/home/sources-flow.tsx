"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Sun } from "@/components/brand/logo";
import { usePageTime } from "@/components/relative-time";
import { formatCount } from "@/lib/faq";

type Props = {
  providers: { label: string; count: number }[];
  totalJobs: number;
  hiringCompanies: number;
  postedToday: number;
  builtAt: string;
};

type Beam = { key: string; d: string; delay: number; outbound: boolean };

const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));

/** "Checked 12 minutes ago, next check in 48 minutes": the hourly refresh runs at five past each hour (UTC). */
function NextCheck({ builtAt }: { builtAt: string }) {
  const now = usePageTime();
  if (now === null) return <p className="mt-5 h-6" />;
  const next = new Date(now);
  next.setUTCMinutes(5, 0, 0);
  if (next.getTime() <= now) next.setUTCHours(next.getUTCHours() + 1);
  const ago = minutes(now - Date.parse(builtAt));
  const until = minutes(next.getTime() - now);
  return (
    <p className="mt-5 inline-flex h-6 items-center gap-2 text-sm text-muted-foreground">
      <span className="relative grid size-2 place-items-center">
        <span className="absolute size-2 rounded-full bg-sun motion-safe:animate-ping" />
        <span className="relative size-2 rounded-full bg-sun" />
      </span>
      Checked {ago < 60 ? `${ago} min` : `${Math.round(ago / 60)} h`} ago · next check in {until} min
    </p>
  );
}

/**
 * Where the roles come from, drawn as it happens: the hiring systems
 * employers use stream into RemoteJobs every hour, and out come the roles,
 * the companies hiring and today's new ones. The beams are measured from the
 * real layout, so they follow it from phone to desktop.
 */
export function SourcesFlow({ providers, totalJobs, hiringCompanies, postedToday, builtAt }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [beams, setBeams] = useState<Beam[]>([]);
  const shown = providers.slice(0, 6);
  const rest = providers.slice(6);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      const frame = element.getBoundingClientRect();
      const hub = element.querySelector<HTMLElement>("[data-hub]")?.getBoundingClientRect();
      const block = element.querySelector<HTMLElement>("[data-hub-block]")?.getBoundingClientRect();
      if (!hub || !block) return;
      const sources = [...element.querySelectorAll<HTMLElement>("[data-source]")].map((node) => node.getBoundingClientRect());
      const outputs = [...element.querySelectorAll<HTMLElement>("[data-output]")].map((node) => node.getBoundingClientRect());
      // Side by side on wide screens, stacked on narrow ones: the beams leave and enter on the facing sides.
      const across = sources.length > 0 && sources[0].right <= hub.left;
      const x = (value: number) => value - frame.left;
      const y = (value: number) => value - frame.top;
      const curve = (x1: number, y1: number, x2: number, y2: number) =>
        across
          ? `M${x1},${y1} C${x1 + (x2 - x1) / 2},${y1} ${x2 - (x2 - x1) / 2},${y2} ${x2},${y2}`
          : `M${x1},${y1} C${x1},${y1 + (y2 - y1) / 2} ${x2},${y2 - (y2 - y1) / 2} ${x2},${y2}`;
      const hubIn = across ? [x(hub.left), y(hub.top + hub.height / 2)] : [x(hub.left + hub.width / 2), y(hub.top)];
      // Stacked, the beams out leave from under the hub's caption rather than crossing it.
      const hubOut = across ? [x(hub.right), y(hub.top + hub.height / 2)] : [x(hub.left + hub.width / 2), y(block.bottom + 4)];
      setBeams([
        ...sources.map((node, index) => {
          const start = across ? [x(node.right), y(node.top + node.height / 2)] : [x(node.left + node.width / 2), y(node.bottom)];
          return { key: `in-${index}`, d: curve(start[0], start[1], hubIn[0], hubIn[1]), delay: index * 0.45, outbound: false };
        }),
        ...outputs.map((node, index) => {
          const end = across ? [x(node.left), y(node.top + node.height / 2)] : [x(node.left + node.width / 2), y(node.top)];
          return { key: `out-${index}`, d: curve(hubOut[0], hubOut[1], end[0], end[1]), delay: 1.2 + index * 0.5, outbound: true };
        }),
      ]);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const outputs = [
    { href: "/jobs", value: totalJobs, label: "remote roles open" },
    { href: "/companies", value: hiringCompanies, label: "companies hiring" },
    { href: "/new", value: postedToday, label: "posted in the last day" },
  ];

  return (
    <section className="home-band relative isolate overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(color-mix(in_oklch,var(--color-foreground)_10%,transparent)_1px,transparent_1.2px)] bg-size-[20px_20px] [mask-image:radial-gradient(ellipse_70%_80%_at_50%_60%,black_30%,transparent_80%)]"
      />
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-2xl">
          <h2 className="text-[clamp(1.75rem,3.6vw,2.75rem)] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance">
            Read straight from the hiring systems employers already use.
          </h2>
          <p className="mt-4 max-w-[36rem] text-pretty text-muted-foreground">
            Never copied from other job sites. Every board is read each hour, so when an employer closes a role, it leaves here
            within the hour.
          </p>
          <NextCheck builtAt={builtAt} />
        </div>

        <div ref={box} className="relative mt-12 grid items-center gap-y-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-x-20">
          <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
            {beams.map((beam) => (
              <g key={beam.key}>
                <path d={beam.d} fill="none" stroke="var(--color-border)" strokeWidth={1.5} />
                <path
                  d={beam.d}
                  fill="none"
                  pathLength={100}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  className={beam.outbound ? "beam-pulse beam-pulse-out" : "beam-pulse"}
                  style={{ animationDelay: `${beam.delay}s` }}
                />
              </g>
            ))}
          </svg>

          <ul className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 lg:justify-items-start">
            {shown.map((provider) => (
              <li key={provider.label} data-source className="flex h-12 items-center justify-between gap-4 rounded-xl border bg-card px-4 lg:w-60 dark:border-white/[0.08] dark:bg-white/[0.035]">
                <span className="truncate font-semibold">{provider.label}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{formatCount(provider.count)}</span>
              </li>
            ))}
            {rest.length > 0 && (
              <li data-source className="flex h-12 items-center gap-2 rounded-xl border border-dashed bg-card/60 px-4 lg:w-60 dark:border-white/[0.12] dark:bg-transparent" title={rest.map((provider) => provider.label).join(", ")}>
                <span className="shrink-0 font-semibold whitespace-nowrap">+{rest.length} more</span>
                <span className="truncate text-sm text-muted-foreground">{rest.map((provider) => provider.label).join(", ")}</span>
              </li>
            )}
          </ul>

          <div data-hub-block className="relative grid justify-items-center gap-3">
            <div data-hub className="relative grid size-28 place-items-center rounded-full border bg-card sm:size-32 dark:border-white/[0.1] dark:bg-[oklch(0.18_0.012_292)]">
              <span aria-hidden className="hub-ring absolute inset-0 rounded-full border border-sun/60" />
              <span aria-hidden className="hub-ring absolute inset-0 rounded-full border border-sun/60 [animation-delay:1.5s]" />
              <Sun className="size-14 sm:size-16" />
            </div>
            <p className="text-sm font-semibold">RemoteJobs</p>
            <p className="-mt-2.5 text-xs text-muted-foreground">Every board, every hour</p>
          </div>

          <ul className="relative grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 lg:justify-items-end">
            {outputs.map((output) => (
              <li key={output.href} data-output className="lg:w-64">
                <Link
                  href={output.href}
                  className="group flex items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3 outline-none transition-colors duration-200 hover:border-primary/50 dark:border-white/[0.08] dark:bg-white/[0.035] focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span>
                    <span className="block text-2xl font-extrabold tracking-tight tabular-nums">{formatCount(output.value)}</span>
                    <span className="block text-sm text-muted-foreground">{output.label}</span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
