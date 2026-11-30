import { usd, type PayBucket } from "@/lib/salaries";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat("en");
const bucketLabel = (bucket: PayBucket) => (bucket.to === null ? `${usd(bucket.from)} and up` : `${usd(bucket.from)}–${usd(bucket.to)}`);

/**
 * Every published range, by its midpoint, on a dollar ruler: one column per
 * $25k step (empty steps kept), the middle half of postings in solid violet,
 * the rest faint, and the median marked. A table follows.
 */
export function PayHistogram({ buckets, p25, p75, median, caption }: { buckets: PayBucket[]; p25: number; p75: number; median: number; caption: string }) {
  if (buckets.length === 0) return null;
  const step = buckets[0].to! - buckets[0].from;
  const start = buckets[0].from;
  const end = buckets.at(-1)!.from + step;
  const at = (value: number) => Math.min(1, Math.max(0, (value - start) / (end - start)));
  const max = Math.max(...buckets.map((bucket) => bucket.count), 1);
  const middle = (bucket: PayBucket) => bucket.from + step / 2 >= p25 && bucket.from + step / 2 <= p75;

  return (
    <figure>
      <div className="relative">
        {/* The median, as a hairline through the columns with its value above. */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 z-10" style={{ left: `${at(median) * 100}%` }}>
          <span className="absolute -top-1 -translate-x-1/2 -translate-y-full rounded-full bg-foreground px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-background tabular-nums">
            median {usd(median)}
          </span>
          <span className="absolute inset-y-0 w-px -translate-x-1/2 bg-foreground/70" />
        </div>
        <ol aria-hidden className="mt-8 flex h-40 items-end gap-[3px] sm:h-52">
          {buckets.map((bucket) => (
            <li
              key={bucket.from}
              title={`${bucketLabel(bucket)}: ${number.format(bucket.count)} postings`}
              className={cn("min-h-px flex-1 rounded-t-[3px]", middle(bucket) ? "bg-chart-bar" : "bg-chart-bar/25", bucket.count === 0 && "bg-transparent")}
              style={{ height: `${(bucket.count / max) * 100}%` }}
            />
          ))}
        </ol>
      </div>

      {/* The ruler: a tick at every step, a label at every round $50k. */}
      <div aria-hidden className="relative mt-1 h-7 border-t border-foreground/25">
        {buckets.map((bucket, index) => {
          const major = bucket.from % (step * 2) === 0;
          return (
            <span key={bucket.from} className="absolute top-0" style={{ left: `${(index / buckets.length) * 100}%` }}>
              <span className={cn("absolute top-0 w-px bg-foreground/25", major ? "h-2" : "h-1")} />
              {major && (
                <span className="absolute top-2.5 -translate-x-1/2 text-[0.6875rem] text-muted-foreground tabular-nums">
                  {usd(bucket.from)}
                  {bucket.to === null && "+"}
                </span>
              )}
            </span>
          );
        })}
      </div>

      <figcaption className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-chart-bar" />
          The middle half of postings, {usd(p25)}–{usd(p75)}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-chart-bar/25" />
          The rest
        </span>
      </figcaption>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th scope="col" className="py-1.5 font-medium">Range midpoint</th>
              <th scope="col" className="py-1.5 text-right font-medium">Postings</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.from} className="border-b last:border-0">
                <th scope="row" className="py-1.5 font-normal">{bucketLabel(bucket)}</th>
                <td className="py-1.5 text-right">{number.format(bucket.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
