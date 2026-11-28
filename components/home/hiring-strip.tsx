import Link from "next/link";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import { cn } from "@/lib/utils";

type Item = { slug: string; name: string; domain: string; badge: string; rising?: boolean };

/** Repeats a short list until one copy is wide enough to fill a wide screen, so the loop never shows a gap. */
function fill(items: Item[], min = 14) {
  if (items.length === 0) return items;
  const out = [...items];
  while (out.length < min) out.push(...items);
  return out;
}

function Row({ label, items, reverse = false, seconds }: { label: string; items: Item[]; reverse?: boolean; seconds: number }) {
  if (items.length === 0) return null;
  const copy = fill(items);
  return (
    <div className="marquee group/row relative flex min-w-0 items-center gap-4">
      <p className="hidden w-36 shrink-0 text-sm font-semibold text-balance sm:block">{label}</p>
      <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]">
        <ul className="marquee-track flex w-max gap-2.5 py-1" data-reverse={reverse || undefined} style={{ ["--marquee-duration" as string]: `${seconds}s` }}>
          {[...copy, ...copy].map((item, index) => {
            const echo = index >= items.length;
            return (
              <li key={`${item.slug}-${index}`} aria-hidden={echo || undefined}>
                <Link
                  href={`/company-profiles/${item.slug}`}
                  tabIndex={echo ? -1 : undefined}
                  className="flex h-12 items-center gap-2.5 rounded-xl border bg-card/70 pr-3 pl-2 dark:border-white/[0.08] dark:bg-white/[0.035] dark:hover:bg-white/[0.06] text-sm whitespace-nowrap outline-none transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- tiny proxied favicons, already sized */}
                    <img src={`/logo/${item.domain}`} alt="" width={32} height={32} loading="lazy" className="size-full object-contain" />
                  </span>
                  <span className="font-semibold">{item.name}</span>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-full px-2 text-xs font-semibold tabular-nums",
                      item.rising ? "bg-hiring text-hiring-foreground" : "bg-secondary text-secondary-foreground",
                    )}
                  >
                    {item.badge}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * Two rows of companies drifting in opposite directions under the globe:
 * the most open roles, and who has been adding roles lately. They keep
 * moving under the pointer; keyboard focus holds a row still.
 */
export function HiringStrip({ hiringNow, heatingUp }: { hiringNow: HomeData["hiringNow"]; heatingUp: HomeData["heatingUp"] }) {
  const most: Item[] = hiringNow.flatMap((company) =>
    company.domain ? [{ slug: company.slug, name: company.name, domain: company.domain, badge: `${formatCount(company.roles)} roles` }] : [],
  );
  const rising: Item[] = heatingUp.flatMap((company) =>
    company.domain ? [{ slug: company.slug, name: company.name, domain: company.domain, badge: `+${formatCount(company.change)}`, rising: true }] : [],
  );
  return (
    <div className="relative -mt-10 bg-background sm:-mt-14">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-2 px-4 py-4 sm:px-6">
        <Row label="Most open roles" items={most} seconds={130} />
        <Row label="Adding roles lately" items={rising} seconds={115} reverse />
      </div>
    </div>
  );
}
