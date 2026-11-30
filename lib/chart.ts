// Small, pure helpers for the hand-drawn SVG charts (components/charts,
// components/market). No chart library: the charts are few and simple.

/** A step of 1, 2, 2.5 or 5 times a power of ten, so axis labels read as round numbers. */
function niceStep(span: number, count: number) {
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

/**
 * Round axis ticks that cover min…max, about `count` of them: 2,412…2,903 gives
 * 2,400, 2,600, 2,800, 3,000. The first and last ticks are the axis's ends.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.1);
    return niceTicks(min - pad, max + pad, count);
  }
  const step = niceStep(max - min, count);
  const first = Math.floor(min / step) * step;
  const last = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let tick = first; tick <= last + step / 2; tick += step) ticks.push(Math.round(tick * 1e6) / 1e6);
  return ticks;
}

/** Maps a value in [d0, d1] onto [r0, r1]. */
export const scale = (d0: number, d1: number, r0: number, r1: number) => (value: number) =>
  d1 === d0 ? (r0 + r1) / 2 : r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);

/**
 * Whole numbers that add up to `total` (100 cells of a waffle), in proportion
 * to the values: each gets its floor, then the largest remainders get the
 * cells left over. A value above zero keeps at least one cell when it can.
 */
export function toWhole(values: number[], total = 100): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum === 0) return values.map(() => 0);
  const exact = values.map((value) => (value / sum) * total);
  const whole = exact.map(Math.floor);
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest);
  let left = total - whole.reduce((a, b) => a + b, 0);
  for (const { index } of order) {
    if (left === 0) break;
    whole[index]++;
    left--;
  }
  return whole;
}
