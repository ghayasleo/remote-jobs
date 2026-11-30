import { describe, expect, it } from "vitest";
import { niceTicks, scale } from "@/lib/chart";

describe("niceTicks", () => {
  it("covers the range with round steps", () => {
    expect(niceTicks(2412, 2903)).toEqual([2400, 2600, 2800, 3000]);
    expect(niceTicks(0, 92)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(15_000, 410_000, 4)).toEqual([0, 100_000, 200_000, 300_000, 400_000, 500_000]);
  });

  it("pads a flat range so the axis still has two ends", () => {
    const ticks = niceTicks(500, 500);
    expect(ticks[0]).toBeLessThan(500);
    expect(ticks.at(-1)).toBeGreaterThan(500);
  });
});

describe("scale", () => {
  it("maps linearly, including reversed ranges (SVG y grows downwards)", () => {
    const y = scale(0, 100, 200, 0);
    expect(y(0)).toBe(200);
    expect(y(50)).toBe(100);
    expect(y(100)).toBe(0);
  });
});
