// The periods the site analytics screen compares: the last 7, 28 or 90 full
// days (today is still filling up), against the same number of days before.

export const RANGES = { "7d": 7, "28d": 28, "90d": 90 } as const;
export type RangeKey = keyof typeof RANGES;
export const DEFAULT_RANGE: RangeKey = "28d";

export function parseRange(value: unknown): RangeKey {
  return typeof value === "string" && value in RANGES ? (value as RangeKey) : DEFAULT_RANGE;
}

const DAY = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in UTC. */
export const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);

export type Period = { start: string; end: string };

/** The range's days, ending yesterday, and the same number of days before them. */
export function periods(range: RangeKey, now = Date.now()): { current: Period; previous: Period; days: number } {
  const days = RANGES[range];
  const today = Math.floor(now / DAY) * DAY;
  return {
    days,
    current: { start: isoDate(today - days * DAY), end: isoDate(today - DAY) },
    previous: { start: isoDate(today - 2 * days * DAY), end: isoDate(today - (days + 1) * DAY) },
  };
}

/** Every date from start to end, inclusive. */
export function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let time = Date.parse(`${start}T00:00:00Z`); time <= Date.parse(`${end}T00:00:00Z`); time += DAY) out.push(isoDate(time));
  return out;
}

/**
 * The change from `previous` to `current` as a fraction (0.25 is +25%), or
 * null when there's nothing to compare with.
 */
export function change(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return (current - previous) / previous;
}
