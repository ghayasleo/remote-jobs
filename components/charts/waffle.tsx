import { toWhole } from "@/lib/chart";
import { cn } from "@/lib/utils";

export type WafflePart = { key: string; label: string; value: number; className: string };

const number = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });

/**
 * A hundred cells, each one percent of the whole, coloured by part in order.
 * The legend names every part with its count and share, so colour never
 * speaks alone; it's also the accessible version.
 */
export function Waffle({ parts, caption, unit }: { parts: WafflePart[]; caption: string; unit: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total === 0) return null;
  const cells = toWhole(parts.map((part) => part.value)).flatMap((count, index) => Array.from({ length: count }, () => parts[index]));
  return (
    // Side by side when the card is wide enough (a container query, so it suits any card), stacked otherwise.
    <figure className="@container">
      <div className="flex flex-col gap-5 @sm:flex-row @sm:items-start">
        <div aria-hidden className="grid w-full max-w-[13rem] shrink-0 grid-cols-10 gap-[3px] self-center @sm:max-w-[10.5rem] @sm:self-start">
          {cells.map((part, index) => (
            <span key={index} className={cn("aspect-square rounded-[3px]", part.className)} />
          ))}
        </div>
        <ul aria-label={caption} className="grid min-w-0 flex-1 gap-1.5 text-sm">
          {parts
            .filter((part) => part.value > 0)
            .map((part) => (
              <li key={part.key} className="flex items-center gap-2">
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", part.className)} />
                <span className="min-w-0 flex-1 truncate">{part.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {number.format(part.value)}
                  <span className="sr-only"> {unit}</span>
                </span>
                <span className="w-10 text-right font-semibold tabular-nums">{percent.format(part.value / total)}</span>
              </li>
            ))}
        </ul>
      </div>
    </figure>
  );
}
