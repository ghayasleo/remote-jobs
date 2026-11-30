import Link from "next/link";
import { cn } from "@/lib/utils";

export type Segment = { key: string; label: string; value: number; className: string; href?: string };

const number = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });

/**
 * One bar split into the parts of a whole, with a legend that names every part
 * and its count (the colour never speaks alone). The legend is the accessible
 * version: a list with every number in it.
 */
export function SegmentedBar({ caption, segments, unit, className }: { caption: string; segments: Segment[]; unit: string; className?: string }) {
  const parts = segments.filter((segment) => segment.value > 0);
  const total = parts.reduce((sum, segment) => sum + segment.value, 0);
  if (total === 0) return null;
  return (
    <figure className={className}>
      <div aria-hidden className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
        {parts.map((segment) => (
          <span key={segment.key} className={cn("min-w-1 first:rounded-l-full last:rounded-r-full", segment.className)} style={{ flexGrow: segment.value }} />
        ))}
      </div>
      <ul aria-label={caption} className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {parts.map((segment) => {
          const body = (
            <>
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", segment.className)} />
              <span>{segment.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {number.format(segment.value)}
                <span className="sr-only"> {unit}</span> · {percent.format(segment.value / total)}
              </span>
            </>
          );
          return (
            <li key={segment.key}>
              {segment.href ? (
                <Link href={segment.href} className="flex items-center gap-1.5 underline-offset-4 hover:underline">
                  {body}
                </Link>
              ) : (
                <span className="flex items-center gap-1.5">{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
