import { describe, expect, it } from "vitest";
import { project, toVector, unproject } from "@/components/home/dot-globe";

describe("globe projection", () => {
  it("finds the same place it drew, from any turn and tilt", () => {
    const places: [number, number][] = [
      [30.4, 69.3],
      [51.5, -0.1],
      [-33.9, 151.2],
      [40.7, -74.0],
      [1.35, 103.8],
    ];
    for (const [lat, lng] of places) {
      for (const phi of [0, 1.2, 3.5, 5.9]) {
        for (const theta of [-0.6, -0.32, 0, 0.4]) {
          const spot = project(toVector(lat, lng), phi, theta);
          if (spot.nz < 0.05) continue; // behind the globe
          const back = unproject(spot.x, spot.y, phi, theta);
          expect(back).not.toBeNull();
          expect(back![0]).toBeCloseTo(lat, 4);
          expect(Math.abs(((back![1] - lng + 540) % 360) - 180)).toBeLessThan(1e-4);
        }
      }
    }
  });

  it("says nothing off the edge of the globe", () => {
    expect(unproject(0.02, 0.02, 0, 0)).toBeNull();
  });
});
