import Link from "next/link";
import { niceTicks } from "@/lib/chart";
import { usd } from "@/lib/salaries";
import { cn } from "@/lib/utils";

/** `tone` is a solid background class for the row ("bg-region-europe-foreground"); violet when left out. */
export type RangeRow = { key: string; label: string; href?: string; low: number; high: number; mid: number; count: number; tone?: string };

/**
 * Typical pay for each row as a bar on one shared dollar axis: from the median
 * bottom of the advertised ranges to the median top, with a dot at the middle
 * posting. The range is also written out, so the bar never speaks alone.
 */
export function RangeRows({ rows, caption }: { rows: RangeRow[]; caption: string }) {
  if (rows.length === 0) return null;
  const ticks = niceTicks(0, Math.max(...rows.map((row) => row.high)), 4);
  const top = ticks.at(-1)!;
  const at = (value: number) => `${(value / top) * 100}%`;
  const grid = (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {ticks.map((tick) => (
        <span key={tick} className="absolute inset-y-0 border-l border-dashed border-border" style={{ left: at(tick) }} />
      ))}
    </div>
  );

  return (
    <figure>
      <ul aria-label={caption} className="grid gap-1">
        {rows.map((row) => {
          const name = row.href ? (
            <Link href={row.href} className="font-medium underline-offset-4 outline-none after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline">
              {row.label}
            </Link>
          ) : (
            <span className="font-medium">{row.label}</span>
          );
          return (
            <li
              key={row.key}
              className={cn(
                "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-xl px-3 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_7.5rem]",
                row.href && "transition-colors duration-150 hover:bg-muted/60 has-[a:focus-visible]:bg-muted/60 dark:hover:bg-white/[0.04]",
              )}
            >
              <p className="col-start-1 row-start-1 min-w-0 truncate text-sm">
                {name}
                <span className="block text-xs text-muted-foreground tabular-nums">{row.count} ranges</span>
              </p>
              <div aria-hidden className="relative col-span-2 col-start-1 row-start-2 h-5 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                {grid}
                <span
                  className={cn("absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full opacity-40", row.tone ?? "bg-chart-bar")}
                  style={{ left: at(row.low), width: `calc(${at(row.high)} - ${at(row.low)})` }}
                />
                <span
                  className={cn("absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background", row.tone ?? "bg-chart-bar")}
                  style={{ left: at(row.mid) }}
                />
              </div>
              <p className="col-start-2 row-start-1 text-right text-sm font-semibold whitespace-nowrap tabular-nums sm:col-start-3">
                {usd(row.low) === usd(row.high) ? usd(row.low) : `${usd(row.low)}–${usd(row.high)}`}
              </p>
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="relative mt-1 h-5 sm:mr-[calc(7.5rem+1rem+0.75rem)] sm:ml-[calc(11rem+1rem+0.75rem)] mx-3">
        {ticks.map((tick) => (
          <span key={tick} className="absolute -translate-x-1/2 text-[0.6875rem] text-muted-foreground tabular-nums" style={{ left: at(tick) }}>
            {usd(tick)}
          </span>
        ))}
      </div>
    </figure>
  );
}
