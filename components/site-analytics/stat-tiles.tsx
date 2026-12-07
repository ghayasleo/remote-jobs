import { change } from "@/lib/analytics/range";
import { formatChange, formatValue, type ValueKind } from "@/lib/analytics/format";
import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: number;
  previous?: number;
  kind?: ValueKind;
  /** For figures where less is better, such as the average position in Google. */
  lowerIsBetter?: boolean;
  note?: string;
};

/** A row of headline figures, each with its change against the period before. */
export function StatTiles({ stats, period }: { stats: Stat[]; period: string }) {
  return (
    // The hairlines between tiles are the grid's background showing through a
    // 1px gap, so the columns always divide the tiles evenly.
    <dl
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border",
        stats.length % 3 === 0 ? "sm:grid-cols-3 lg:grid-cols-6" : "lg:grid-cols-4",
      )}
    >
      {stats.map((stat) => {
        const fraction = stat.previous === undefined ? null : change(stat.value, stat.previous);
        const text = formatChange(fraction);
        const better = fraction === null || Math.round(fraction * 100) === 0 ? null : fraction > 0 !== Boolean(stat.lowerIsBetter);
        return (
          <div key={stat.label} className="bg-card p-4">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight">{formatValue(stat.value, stat.kind ?? "count")}</dd>
            {text && (
              <dd
                className={cn(
                  "mt-0.5 text-xs font-medium",
                  better === null ? "text-muted-foreground" : better ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
                )}
              >
                <span aria-hidden>{better === null ? "" : (fraction ?? 0) > 0 ? "↑ " : "↓ "}</span>
                {text} <span className="font-normal text-muted-foreground">vs {period}</span>
              </dd>
            )}
            {stat.note && <dd className="mt-0.5 text-xs text-muted-foreground">{stat.note}</dd>}
          </div>
        );
      })}
    </dl>
  );
}
