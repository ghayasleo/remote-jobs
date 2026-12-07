import { formatValue, type ValueKind } from "@/lib/analytics/format";

export type BarRow = { label: string; value: number; detail?: string };

/**
 * A ranked list: each row's name and figure, with a bar for its size against
 * the largest. The figures are text, so nothing hides behind a hover.
 */
export function BarList({
  title,
  unit,
  rows,
  kind = "count",
  empty = "Nothing yet for this period.",
  whole,
}: {
  title: string;
  unit: string;
  rows: BarRow[];
  kind?: ValueKind;
  empty?: string;
  /** Bars measure against this (1 for shares) instead of the largest row. */
  whole?: number;
}) {
  const max = whole ?? Math.max(0, ...rows.map((row) => row.value));
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4">
      <h3 className="flex items-baseline justify-between gap-3 text-sm font-semibold">
        {title}
        <span className="text-xs font-normal text-muted-foreground">{unit}</span>
      </h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {rows.map((row) => (
            <li key={row.label} className="min-w-0" title={`${row.label}: ${formatValue(row.value, kind)} ${unit}${row.detail ? ` · ${row.detail}` : ""}`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{row.label || "(none)"}</span>
                <span className="shrink-0 font-medium tabular-nums">{formatValue(row.value, kind)}</span>
              </div>
              {row.detail && <p className="truncate text-xs text-muted-foreground">{row.detail}</p>}
              <div aria-hidden className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-chart-bar" style={{ width: `${max > 0 && row.value > 0 ? Math.min(100, Math.max(1.5, (row.value / max) * 100)) : 0}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
