import Link from "next/link";
import { salaryRolePath, usdRange, type SalaryRole } from "@/lib/salaries";

/**
 * The best-paid roles as cards, each with its range drawn on the same ruler
 * (zero to the top range shown), so a glance compares them.
 */
export function PaySlips({ roles }: { roles: SalaryRole[] }) {
  if (roles.length === 0) return null;
  const top = Math.max(...roles.map((role) => role.max ?? role.min ?? 0), 1);
  const at = (value: number) => `${(value / top) * 100}%`;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {roles.map((role) => {
        const low = role.min ?? role.max ?? 0;
        const high = role.max ?? role.min ?? 0;
        return (
          <li
            key={`${role.company}-${role.id}`}
            className="relative flex flex-col rounded-2xl border p-4 transition-colors duration-150 hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 dark:border-white/[0.08] dark:hover:bg-white/[0.03]"
          >
            <h3 className="line-clamp-2 leading-snug font-semibold">
              <Link href={salaryRolePath(role)} className="outline-none after:absolute after:inset-0 after:content-['']">
                {role.title}
              </Link>
            </h3>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{[role.companyName, role.location].filter(Boolean).join(" · ")}</p>
            <div className="mt-auto flex items-center gap-3 pt-4">
              <span aria-hidden className="relative h-1.5 flex-1 rounded-full bg-muted">
                <span className="absolute inset-y-0 rounded-full bg-chart-bar" style={{ left: at(low), width: `max(0.375rem, calc(${at(high)} - ${at(low)}))` }} />
              </span>
              <span className="text-sm font-bold whitespace-nowrap tabular-nums">{usdRange(role)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
