/**
 * A small trend line, drawn once on the server, optionally over a faint area
 * down to zero. Decorative: the numbers beside it carry the meaning.
 */
export function Sparkline({ values, className, fill = false, width = 120, height = 28 }: { values: number[]; className?: string; fill?: boolean; width?: number; height?: number }) {
  if (values.length < 3) return null;
  const max = Math.max(...values, 1);
  const coords = values.map((value, index) => [(index / (values.length - 1)) * width, height - 2 - (value / max) * (height - 4)] as const);
  const points = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} aria-hidden>
      {fill && <polygon points={`0,${height} ${points} ${width},${height}`} fill="currentColor" opacity={0.12} />}
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
