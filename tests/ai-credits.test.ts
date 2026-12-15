import { describe, expect, it } from "vitest";
import { aiStatusLabel, canTailor, creditsProblem, positiveSetting, renewsAt, usageCost, type AiStatus } from "@/lib/ai/credits-model";

const credits = (left: number, paused = false): AiStatus => ({
  source: "credits",
  modelLabel: "Claude Sonnet 5.5",
  included: 30,
  left,
  renewsAt: "2027-01-01T00:00:00.000Z",
  paused,
});
const ownKey: AiStatus = { source: "own-key", providerLabel: "OpenAI", modelLabel: "gpt-5" };
const free = (left: number, paused = false): AiStatus => ({
  source: "free",
  modelLabel: "Claude Sonnet 5.5",
  included: 1,
  left,
  renewsAt: "2027-01-01T00:00:00.000Z",
  paused,
});

describe("built-in AI credits", () => {
  it("prices a request at Claude Sonnet 5.5's rates", () => {
    // A typical tailoring: about 4,000 tokens in and 4,000 out.
    expect(usageCost(4_000, 4_000)).toBeCloseTo(0.048);
    expect(usageCost(0, 0)).toBe(0);
  });

  it("renews on the first of next month, UTC, across the year end", () => {
    expect(renewsAt(new Date("2026-12-14T10:00:00Z")).toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(renewsAt(new Date("2026-01-31T23:59:59Z")).toISOString()).toBe("2026-02-01T00:00:00.000Z");
  });

  it("reads settings only when they're positive numbers", () => {
    expect(positiveSetting("25", 20)).toBe(25);
    expect(positiveSetting("0", 20)).toBe(20);
    expect(positiveSetting("-5", 20)).toBe(20);
    expect(positiveSetting("lots", 20)).toBe(20);
    expect(positiveSetting(undefined, 30)).toBe(30);
  });

  it("tailors with credits left, or with the person's own key", () => {
    expect(canTailor(credits(3))).toBe(true);
    expect(canTailor(credits(0))).toBe(false);
    expect(canTailor(credits(3, true))).toBe(false);
    expect(canTailor(ownKey)).toBe(true);
    expect(canTailor(null)).toBe(false);
  });

  it("says why the included CVs can't be used", () => {
    expect(creditsProblem(credits(0))).toBe("You’ve used your 30 tailored CVs this month. More on 1 January, or use your own AI key.");
    expect(creditsProblem(credits(5, true))).toBe("Tailoring with the included CVs is paused until 1 January. Your own AI key works meanwhile.");
    expect(creditsProblem(credits(5))).toBeNull();
    expect(creditsProblem(ownKey)).toBeNull();
    expect(creditsProblem(null)).toBeNull();
  });

  it("labels the state beside AI tailoring", () => {
    expect(aiStatusLabel(credits(27))).toBe("27 left");
    expect(aiStatusLabel(credits(27, true))).toBe("Paused");
    expect(aiStatusLabel(ownKey)).toBe("OpenAI");
    expect(aiStatusLabel(null)).toBe("Off");
  });

  it("handles the free tailored CV every account gets", () => {
    expect(canTailor(free(1))).toBe(true);
    expect(canTailor(free(0))).toBe(false);
    expect(canTailor(free(1, true))).toBe(false);
    expect(creditsProblem(free(1))).toBeNull();
    expect(creditsProblem(free(0))).toBe("You’ve used your free tailored CV. The paid plans include more.");
    // Used beats paused: it isn't coming back on the 1st.
    expect(creditsProblem(free(0, true))).toBe("You’ve used your free tailored CV. The paid plans include more.");
    expect(creditsProblem(free(1, true))).toBe("Free tailoring is paused until 1 January.");
    expect(aiStatusLabel(free(1))).toBe("1 free");
    expect(aiStatusLabel(free(0))).toBe("Free one used");
    expect(aiStatusLabel(free(1, true))).toBe("Paused");
  });
});
