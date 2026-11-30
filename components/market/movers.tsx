import Link from "next/link";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { CompanyLogo } from "@/components/company/company-logo";
import { surface } from "@/components/ui/surface";
import type { Market } from "@/lib/data/market";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sparkline } from "./sparkline";

const number = new Intl.NumberFormat("en");

/**
 * One side of the movers board, like a market's gainers and losers: each
 * company's open remote roles over the weeks, where they went from and to,
 * and the change, biggest first.
 */
export function Movers({ id, title, hint, rows, rising }: { id: string; title: string; hint: string; rows: Market["heatingUp"]; rising: boolean }) {
  const Icon = rising ? TrendingUpIcon : TrendingDownIcon;
  return (
    <section aria-labelledby={id} className={cn(surface, "flex flex-col p-5 sm:p-6")}>
      <h3 id={id} className="flex items-center gap-2 text-lg font-bold tracking-tight">
        <Icon className={cn("size-5 shrink-0", rising ? "text-hiring-foreground" : "text-muted-foreground")} aria-hidden />
        {title}
      </h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">No company {rising ? "grew" : "shrank"} enough to count this time.</p>
      ) : (
        <ol className="mt-4 -mx-2 grid gap-0.5">
          {rows.map((row) => (
            <li key={row.slug} className="relative flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-150 hover:bg-muted/60 has-[a:focus-visible]:bg-muted/60 dark:hover:bg-white/[0.04]">
              <CompanyLogo name={row.name} domain={row.domain} />
              <div className="min-w-0 flex-1">
                <Link href={`/company-profiles/${row.slug}`} className="block truncate font-semibold outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                  {row.name}
                </Link>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {number.format(row.then)} → {number.format(row.now)} since {formatDate(row.since)}
                </p>
              </div>
              <Sparkline values={row.series} fill width={88} height={30} className={cn("hidden shrink-0 sm:block", rising ? "text-hiring-mark" : "text-muted-foreground")} />
              <p className={cn("w-12 shrink-0 text-right text-lg font-bold tabular-nums", rising ? "text-hiring-foreground" : "text-muted-foreground")}>
                {row.change > 0 ? "+" : "−"}
                {number.format(Math.abs(row.change))}
                <span className="sr-only"> open remote roles</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
