// Number formats for the site analytics screen.

const whole = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const oneDecimal = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export type ValueKind = "count" | "percent" | "seconds" | "decimal";

/** 1,284 below 10,000, then 12.9K. */
export const formatCount = (value: number) => (Math.abs(value) < 10_000 ? whole.format(Math.round(value)) : compact.format(value));

/** 1m 23s, or 45s. */
export function formatDuration(seconds: number) {
  const total = Math.round(seconds);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  return `${minutes}m ${String(total % 60).padStart(2, "0")}s`;
}

export function formatValue(value: number, kind: ValueKind) {
  if (kind === "percent") return percent.format(value);
  if (kind === "seconds") return formatDuration(value);
  if (kind === "decimal") return oneDecimal.format(value);
  return formatCount(value);
}

/** "+12%" or "−8%" (a real minus sign), or null when there's nothing to compare with. */
export function formatChange(fraction: number | null) {
  if (fraction === null || !Number.isFinite(fraction)) return null;
  const rounded = Math.round(fraction * 100);
  if (rounded === 0) return "0%";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}%`;
}
