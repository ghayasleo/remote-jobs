"use client";

import { useRef, useState } from "react";
import { niceTicks, scale } from "@/lib/chart";
import { formatValue, type ValueKind } from "@/lib/analytics/format";

export type TrendPoint = { date: string; value: number };

const long = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const short = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const at = (date: string) => new Date(`${date}T00:00:00Z`);

// The SVG stretches to the figure's width (preserveAspectRatio none); the line
// keeps its weight with a non-scaling stroke, and every label is HTML.
const WIDTH = 1000;
const HEIGHT = 200;

/**
 * One figure per day: a line over a light wash, from zero. The day under the
 * pointer (or picked with the arrow keys) is read out above it, the total for
 * the period otherwise. The same numbers are in a table below.
 */
export function TrendChart({
  caption,
  points,
  kind = "count",
  total,
}: {
  caption: string;
  points: TrendPoint[];
  kind?: ValueKind;
  /** What the readout shows when no day is picked, e.g. "1,204 in 28 days". */
  total: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const plot = useRef<SVGSVGElement>(null);
  if (points.length === 0) return null;
  const last = points.length - 1;
  const day = picked === null ? null : points[picked];

  const ticks = niceTicks(0, Math.max(1, ...points.map((point) => point.value)), 3);
  const y = scale(0, ticks.at(-1)!, HEIGHT - 2, 6);
  const x = (index: number) => (last === 0 ? WIDTH / 2 : (index / last) * WIDTH);
  const line = points.map((point, index) => `${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(" ");
  const area = `0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`;

  // Measured on the plot itself: the box around it also holds the axis labels.
  const pick = (clientX: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    setPicked(Math.max(0, Math.min(last, Math.round(((clientX - box.left) / box.width) * last))));
  };

  return (
    <figure className="min-w-0 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <figcaption className="text-sm font-semibold">{caption}</figcaption>
        <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
          {day ? (
            <>
              <span className="font-medium text-foreground">{formatValue(day.value, kind)}</span> on {long.format(at(day.date))}
            </>
          ) : (
            total
          )}
        </p>
      </div>

      <div
        role="group"
        tabIndex={0}
        aria-label={`${caption}. Use the left and right arrow keys to read each day.`}
        className="relative mt-4 touch-pan-y rounded-lg pr-10 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
        onPointerMove={(event) => pick(event.clientX)}
        onPointerDown={(event) => pick(event.clientX)}
        onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
        onBlur={() => setPicked(null)}
        onKeyDown={(event) => {
          const from = picked ?? last;
          const moves: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last };
          if (!(event.key in moves)) return;
          event.preventDefault();
          setPicked(Math.max(0, Math.min(last, moves[event.key])));
        }}
      >
        <svg ref={plot} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="block h-36 w-full overflow-visible sm:h-44" aria-hidden>
          {ticks.map((tick) => (
            <line key={tick} x1={0} x2={WIDTH} y1={y(tick)} y2={y(tick)} className="stroke-border" vectorEffect="non-scaling-stroke" />
          ))}
          <polygon points={area} className="fill-chart-bar/10" />
          <polyline points={line} fill="none" className="stroke-chart-bar" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {picked !== null && (
            <line x1={x(picked)} x2={x(picked)} y1={0} y2={HEIGHT} className="stroke-foreground/20" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        {/* The picked day's point, as HTML so it stays round on a stretched SVG. */}
        {day && picked !== null && (
          <span
            aria-hidden
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-bar ring-2 ring-card"
            style={{ left: `calc((100% - 2.5rem) * ${x(picked) / WIDTH})`, top: `${(y(day.value) / HEIGHT) * 100}%` }}
          />
        )}
        {ticks.map((tick) => (
          <span
            key={tick}
            aria-hidden
            className="absolute right-0 -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
            style={{ top: `${(y(tick) / HEIGHT) * 100}%` }}
          >
            {formatValue(tick, kind === "percent" ? "percent" : "count")}
          </span>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex justify-between pr-10 text-xs text-muted-foreground">
        <span>{short.format(at(points[0].date))}</span>
        <span>{short.format(at(points[last].date))}</span>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">{caption}, by day</caption>
            <thead>
              <tr className="border-b text-muted-foreground">
                <th scope="col" className="py-1.5 font-medium">Day</th>
                <th scope="col" className="py-1.5 text-right font-medium">{caption}</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((point) => (
                <tr key={point.date} className="border-b last:border-0">
                  <th scope="row" className="py-1.5 font-normal">{long.format(at(point.date))}</th>
                  <td className="py-1.5 text-right">{formatValue(point.value, kind)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
