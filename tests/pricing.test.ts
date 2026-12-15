import { describe, expect, it } from "vitest";
import { COUNTRY_CODES } from "@/lib/country-codes";
import {
  LOWER_PRICE_COUNTRIES,
  LOWER_PRICE_REGIONS,
  PLANS,
  PLAN_IDS,
  TAILORED_PER_MONTH,
  hasLowerPrice,
  lowerPriceRegionList,
  priceFor,
} from "@/lib/pricing";

describe("prices", () => {
  it("are $9 and $5, or $5 and $3 where they're lower", () => {
    expect(priceFor("ai-included")).toBe(9);
    expect(priceFor("own-key")).toBe(5);
    expect(priceFor("ai-included", "Pakistan")).toBe(5);
    expect(priceFor("own-key", "India")).toBe(3);
    expect(priceFor("ai-included", "United States")).toBe(9);
    expect(priceFor("ai-included", "Atlantis")).toBe(9);
  });

  it("are lower in South Asia, Southeast Asia, Africa, Latin America and Eastern Europe outside the EU", () => {
    const lower = ["Pakistan", "India", "Bangladesh", "Sri Lanka", "Vietnam", "Philippines", "Indonesia", "Malaysia", "Nigeria", "Kenya", "Egypt", "Morocco", "South Africa", "Brazil", "Argentina", "Mexico", "Colombia", "Ukraine", "Serbia", "Moldova", "Armenia"];
    const standard = ["United States", "United Kingdom", "Germany", "Poland", "Romania", "United Arab Emirates", "Saudi Arabia", "Singapore", "Japan", "Australia", "Turkey", "Israel"];
    for (const name of lower) expect(hasLowerPrice(name), name).toBe(true);
    for (const name of standard) expect(hasLowerPrice(name), name).toBe(false);
    expect(hasLowerPrice(null)).toBe(false);
  });

  it("list each country once, by ISO code", () => {
    const codes = LOWER_PRICE_REGIONS.flatMap((region) => region.codes);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[A-Z]{2}$/);
    expect(LOWER_PRICE_COUNTRIES.size).toBe(codes.length);
    // Every site country named in a lower-price region is one the picker offers.
    for (const code of codes) if (COUNTRY_CODES[code]) expect(hasLowerPrice(COUNTRY_CODES[code])).toBe(true);
  });

  it("keep Own AI key cheaper than AI included, and the lower prices lower", () => {
    for (const plan of PLAN_IDS) expect(PLANS[plan].lowerPrice).toBeLessThan(PLANS[plan].price);
    expect(PLANS["own-key"].price).toBeLessThan(PLANS["ai-included"].price);
    expect(PLANS["own-key"].lowerPrice).toBeLessThan(PLANS["ai-included"].lowerPrice);
  });

  it("still cover a month of included tailoring at the lower price, after Paddle's fee", () => {
    // About 9 cents at most for one tailored CV on Claude Sonnet 5.5, and
    // Paddle keeps 5% + 50 cents of each payment.
    const mostPerCv = 0.09;
    const kept = PLANS["ai-included"].lowerPrice * 0.95 - 0.5;
    expect(kept).toBeGreaterThan(TAILORED_PER_MONTH * mostPerCv);
  });

  it("name the regions in a sentence", () => {
    expect(lowerPriceRegionList()).toBe("South Asia, Southeast Asia, Africa, Latin America and Eastern Europe outside the EU");
  });
});
