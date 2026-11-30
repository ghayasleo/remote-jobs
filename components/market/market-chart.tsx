"use client";

import { useState } from "react";
import { niceTicks, scale } from "@/lib/chart";
import { cn } from "@/lib/utils";

export type MarketDay = { date: string; remoteRoles: number; opened: number | null; closed: number | null };

const number = new Intl.NumberFormat("en");
const short = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const at = (date: string) => new Date(`${date}T00:00:00Z`);

// The SVGs stretch to the figure's width (preserveAspectRatio none); lines keep
// their weight with non-scaling strokes, and every label is HTML beside them.
const WIDTH = 1000;
const LINE_HEIGHT = 200;
const BAR_HEIGHT = 100;

/**
 * The market's own chart, drawn like a stock chart: open remote roles as a line
 * on top, and each day's volume underneath, roles opened rising in the hiring
 * gold and roles closed falling in grey, both on one day axis. One day is read
 * out above it: the latest by default, the one under the pointer, or the one
 * picked with the arrow keys. The same numbers are in a table below.
 */
export function MarketChart({ days, caption }: { days: MarketDay[]; caption: string }) {
  const last = days.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? last;
  const day = days[index];

  const counts = days.map((d) => d.remoteRoles);
  const ticks = niceTicks(Math.min(...counts), Math.max(...counts), 3);
  const y = scale(ticks[0], ticks.at(-1)!, LINE_HEIGHT - 6, 6);
  const column = WIDTH / days.length;
  const x = (i: number) => (i + 0.5) * column;
  const points = days.map((d, i) => `${x(i).toFixed(1)},${y(d.remoteRoles).toFixed(1)}`).join(" ");

  const volume = Math.max(1, ...days.flatMap((d) => [d.opened ?? 0, d.closed ?? 0]));
  const half = BAR_HEIGHT / 2;
  const bar = scale(0, volume, 0, half - 2);
  const barWidth = Math.min(column * 0.62, 28);

  const pick = (clientX: number, box: DOMRect) =>
    setPicked(Math.max(0, Math.min(last, Math.floor(((clientX - box.left) / box.width) * days.length))));

  return (
    <figure>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <figcaption className="text-sm font-semibold">{caption}</figcaption>
        <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
          <span className="font-medium text-foreground">{long.format(at(day.date))}</span>
          {" · "}
          {number.format(day.remoteRoles)} open
          {day.opened === null ? (
            " · first day recorded"
          ) : (
            <>
              {" · "}
              <span className="text-hiring-foreground">
                {day.opened > 0 && "+"}
                {number.format(day.opened)} opened
              </span>
              {" · "}
              {(day.closed ?? 0) > 0 && "−"}
              {number.format(day.closed ?? 0)} closed
            </>
          )}
        </p>
      </div>

      <div
        role="group"
        tabIndex={0}
        aria-label={`${caption}. Use the left and right arrow keys to read each day.`}
        className="relative mt-4 touch-pan-y rounded-xl outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
        onPointerMove={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerDown={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
        onKeyDown={(event) => {
          const moves: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last };
          if (!(event.key in moves)) return;
          event.preventDefault();
          setPicked(Math.max(0, Math.min(last, moves[event.key])));
        }}
      >
        {/* Open roles. Gridlines at round numbers, labelled on the right. */}
        <div className="relative pr-12">
          <svg viewBox={`0 0 ${WIDTH} ${LINE_HEIGHT}`} preserveAspectRatio="none" className="block h-44 w-full overflow-visible sm:h-56" aria-hidden>
            {ticks.map((tick) => (
              <line key={tick} x1={0} x2={WIDTH} y1={y(tick)} y2={y(tick)} className="stroke-border" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
            ))}
            <line x1={x(index)} x2={x(index)} y1={0} y2={LINE_HEIGHT} className="stroke-foreground/15" vectorEffect="non-scaling-stroke" />
            <polyline points={points} fill="none" className="stroke-chart-bar" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* The picked day's point, as HTML so it stays round on a stretched SVG. */}
          <span
            aria-hidden
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-chart-bar shadow-[0_0_0_1px_var(--color-chart-bar)] transition-[left,top] duration-150 ease-out"
            style={{ left: `calc((100% - 3rem) * ${x(index) / WIDTH})`, top: `${(y(day.remoteRoles) / LINE_HEIGHT) * 100}%` }}
          />
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden
              className="absolute right-0 -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
              style={{ top: `${(y(tick) / LINE_HEIGHT) * 100}%` }}
            >
              {number.format(tick)}
            </span>
          ))}
        </div>

        {/* Each day's volume: opened up from the middle, closed down from it. */}
        <div className="relative mt-3 pr-12">
          <svg viewBox={`0 0 ${WIDTH} ${BAR_HEIGHT}`} preserveAspectRatio="none" className="block h-16 w-full sm:h-20" aria-hidden>
            <line x1={0} x2={WIDTH} y1={half} y2={half} className="stroke-border" vectorEffect="non-scaling-stroke" />
            {days.map((d, i) =>
              d.opened === null ? null : (
                <g key={d.date} className={cn("transition-opacity duration-150", i !== index && picked !== null && "opacity-55")}>
                  <rect x={x(i) - barWidth / 2} y={half - bar(d.opened)} width={barWidth} height={bar(d.opened)} rx={2} className="fill-hiring-mark" />
                  <rect x={x(i) - barWidth / 2} y={half + 1} width={barWidth} height={bar(d.closed ?? 0)} rx={2} className="fill-muted-foreground/45" />
                </g>
              ),
            )}
          </svg>
          <span aria-hidden className="absolute top-0 right-0 text-xs text-muted-foreground">
            opened
          </span>
          <span aria-hidden className="absolute right-0 bottom-0 text-xs text-muted-foreground">
            closed
          </span>
        </div>

        <div aria-hidden className="mt-2 flex justify-between pr-12 text-xs text-muted-foreground">
          <span>{short.format(at(days[0].date))}</span>
          <span>{short.format(at(days[last].date))}</span>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">{caption}, by day</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th scope="col" className="py-1.5 font-medium">Day</th>
              <th scope="col" className="py-1.5 text-right font-medium">Open</th>
              <th scope="col" className="py-1.5 text-right font-medium">Opened</th>
              <th scope="col" className="py-1.5 text-right font-medium">Closed</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date} className="border-b last:border-0">
                <th scope="row" className="py-1.5 font-normal">{long.format(at(d.date))}</th>
                <td className="py-1.5 text-right">{number.format(d.remoteRoles)}</td>
                <td className="py-1.5 text-right">{d.opened === null ? "–" : number.format(d.opened)}</td>
                <td className="py-1.5 text-right">{d.closed === null ? "–" : number.format(d.closed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
