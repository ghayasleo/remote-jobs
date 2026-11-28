"use client";

import { usePageTime } from "@/components/relative-time";
import { formatDate } from "@/lib/format";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const spoken = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const fallback = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });

function ages(ms: number): [short: string, long: string] {
  if (ms < HOUR) {
    const minutes = Math.max(1, Math.round(ms / 60_000));
    return [`${minutes}m`, spoken.format(-minutes, "minute")];
  }
  if (ms < DAY) {
    const hours = Math.round(ms / HOUR);
    return [`${hours}h`, spoken.format(-hours, "hour")];
  }
  const days = Math.round(ms / DAY);
  return days < 60 ? [`${days}d`, spoken.format(-days, "day")] : [`${Math.round(days / 30)}mo`, spoken.format(-Math.round(days / 30), "month")];
}

/** "9h" in the browser (read aloud as "9 hours ago"); a short date in the prerendered HTML. */
export function ShortAge({ iso, className }: { iso: string | null; className?: string }) {
  const now = usePageTime();
  if (!iso) return <span className={className} />;
  const [short, long] = now === null ? [fallback.format(new Date(iso)), formatDate(iso)] : ages(now - Date.parse(iso));
  return (
    <time dateTime={iso} title={formatDate(iso)} aria-label={`Posted ${long}`} className={className}>
      {short}
    </time>
  );
}
