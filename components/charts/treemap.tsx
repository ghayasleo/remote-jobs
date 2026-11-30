import Link from "next/link";
import { treemap } from "@/lib/treemap";

export type TreemapItem = { key: string; label: string; value: number; href?: string };

const number = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });
// Laid out in a 100-wide box: wide on larger screens, nearly square on phones
// (where a wide box would crush the small tiles), drawn in percentages.
const W = 100;
const WIDE = 56;
const TALL = 120;

function Tiles({ items, total, unit, height, caption, className }: { items: TreemapItem[]; total: number; unit: string; height: number; caption: string; className: string }) {
  const tiles = treemap(items, (item) => item.value, W, height);
  const biggest = tiles[0]?.item.value ?? 1;
  return (
    <ul aria-label={caption} className={className} style={{ aspectRatio: `${W} / ${height}` }}>
      {tiles.map(({ item, x, y, width, height: h }) => {
        // Violet mixed into the card: the biggest tile deepest, the smallest still clearly tinted.
        // White text only on the deepest tiles, where it keeps 4.5:1; ink on the rest.
        const depth = Math.round(38 + 54 * Math.sqrt(item.value / biggest));
        const roomy = width * h > 70 && width > 12;
        const body = (
          <>
            <span className="block truncate font-semibold">{item.label}</span>
            {roomy && (
              <span className="block text-xs tabular-nums opacity-85">
                {number.format(item.value)} · {percent.format(item.value / total)}
              </span>
            )}
            <span className="sr-only">
              {" "}
              {number.format(item.value)} {unit}, {percent.format(item.value / total)}
            </span>
          </>
        );
        const className = `absolute block overflow-hidden rounded-xl p-2.5 text-sm leading-tight outline-none ring-background transition-[filter] duration-150 hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-3 ${depth >= 80 ? "text-white" : "text-foreground"}`;
        const style = {
          left: `calc(${(x / W) * 100}% + 2px)`,
          top: `calc(${(y / height) * 100}% + 2px)`,
          width: `calc(${(width / W) * 100}% - 4px)`,
          height: `calc(${(h / height) * 100}% - 4px)`,
          background: `color-mix(in oklch, var(--chart-bar) ${depth}%, var(--card))`,
        };
        return (
          <li key={item.key}>
            {item.href ? (
              <Link href={item.href} title={item.label} className={className} style={style}>
                {body}
              </Link>
            ) : (
              <span title={item.label} className={className} style={style}>
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The whole as tiles sized by their share, biggest first (squarified, so tiles
 * stay near square). Every tile is a link with its name, count and share
 * written on it when it fits; a table follows for the small ones.
 */
export function Treemap({ items, caption, unit }: { items: TreemapItem[]; caption: string; unit: string }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const tiles = treemap(items, (item) => item.value, W, WIDE);
  if (tiles.length === 0) return null;
  return (
    <figure>
      {/* One layout per screen size; the other is display:none, so it's neither seen nor focused. */}
      <Tiles items={items} total={total} unit={unit} height={TALL} caption={caption} className="relative w-full sm:hidden" />
      <Tiles items={items} total={total} unit={unit} height={WIDE} caption={caption} className="relative hidden w-full sm:block" />
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th scope="col" className="py-1.5 font-medium">Name</th>
              <th scope="col" className="py-1.5 text-right font-medium">{unit}</th>
              <th scope="col" className="py-1.5 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {tiles.map(({ item }) => (
              <tr key={item.key} className="border-b last:border-0">
                <th scope="row" className="py-1.5 font-normal">{item.label}</th>
                <td className="py-1.5 text-right">{number.format(item.value)}</td>
                <td className="py-1.5 text-right">{percent.format(item.value / total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
