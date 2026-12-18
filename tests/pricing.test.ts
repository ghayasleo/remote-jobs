import { describe, expect, it } from "vitest";
import { COUNTRY_CODES } from "@/lib/country-codes";
import {
  LOCAL_PRICES,
  LOWER_PRICE_COUNTRIES,
  LOWER_PRICE_REGIONS,
  PADDLE_UNSUPPORTED,
  PLANS,
  PLAN_IDS,
  TAILORED_PER_MONTH,
  canBuyFrom,
  hasLowerPrice,
  lowerPriceRegionList,
  paddleOverrides,
  priceFor,
  priceLabel,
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

  it("are in rupees in India, with GST included", () => {
    expect(priceLabel("ai-included", "India")).toBe("₹449");
    expect(priceLabel("own-key", "India")).toBe("₹279");
    expect(priceLabel("ai-included", "Pakistan")).toBe("$5");
    expect(priceLabel("ai-included", "United States")).toBe("$9");
    expect(priceLabel("own-key")).toBe("$5");
  });

  it("can be bought from every country the picker offers, since Paddle sells to all of them", () => {
    for (const [code, name] of Object.entries(COUNTRY_CODES)) expect(canBuyFrom(name), name).toBe(!PADDLE_UNSUPPORTED.has(code));
    for (const name of Object.values(COUNTRY_CODES)) expect(canBuyFrom(name), name).toBe(true);
    expect(canBuyFrom(null)).toBe(true);
  });

  it("go to Paddle as the lower US dollar price where Paddle sells, and rupees in India", () => {
    for (const plan of PLAN_IDS) {
      const [lower, ...local] = paddleOverrides(plan);
      expect(lower.unit_price).toEqual({ amount: String(PLANS[plan].lowerPrice * 100), currency_code: "USD" });
      expect(lower.country_codes).toContain("PK");
      expect(lower.country_codes).not.toContain("IN");
      for (const code of lower.country_codes) expect(PADDLE_UNSUPPORTED.has(code), code).toBe(false);
      expect(lower.country_codes.length).toBe([...LOWER_PRICE_COUNTRIES].filter((code) => !PADDLE_UNSUPPORTED.has(code) && !LOCAL_PRICES[code]).length);
      expect(local).toEqual([{ country_codes: ["IN"], unit_price: { amount: String(LOCAL_PRICES.IN.prices[plan] * 100), currency_code: "INR" } }]);
    }
  });
});
