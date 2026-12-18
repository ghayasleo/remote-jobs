// The paid plans and their prices. This file imports nothing, so scripts run
// by Node (scripts/paddle-setup.mts) can read it too; lib/pricing.ts adds the
// lookups by the site's country names and is what the app imports.
//
// Making, importing and matching CVs are free for
// every account, along with FREE_TAILORED tailored CVs; the plans differ in
// what tailors a CV for a job after that. "AI included" uses the site's own AI (see
// lib/ai/credits.ts), a set number of tailored CVs a month. "Own AI key" uses
// the person's own key, billed by their AI provider. Prices are US dollars a
// month, lower where the same price takes a much bigger share of a salary,
// and in rupees in India (Paddle offers UPI only for rupee prices). Payments
// go through Paddle (lib/billing/): each plan is one Paddle price with country
// overrides made from this file (paddleOverrides, used by
// scripts/paddle-setup.mts), and Paddle can't sell to PADDLE_UNSUPPORTED.

export type PlanId = "ai-included" | "own-key";

export const PLAN_IDS: PlanId[] = ["ai-included", "own-key"];

/** Tailored CVs a month on the AI included plan. */
export const TAILORED_PER_MONTH = 30;

/** Tailored CVs every account gets free, once, on the site's AI. */
export const FREE_TAILORED = 1;

export const PLANS: Record<PlanId, { name: string; price: number; lowerPrice: number }> = {
  "ai-included": { name: "AI included", price: 9, lowerPrice: 5 },
  "own-key": { name: "Own AI key", price: 5, lowerPrice: 3 },
};

/** Where the lower prices apply, by ISO 3166-1 alpha-2 code. */
export const LOWER_PRICE_REGIONS: { name: string; codes: string[] }[] = [
  { name: "South Asia", codes: ["BD", "BT", "IN", "LK", "MV", "NP", "PK"] },
  { name: "Southeast Asia", codes: ["ID", "KH", "LA", "MM", "MY", "PH", "TH", "TL", "VN"] },
  {
    name: "Africa",
    codes: [
      "AO", "BF", "BI", "BJ", "BW", "CD", "CF", "CG", "CI", "CM", "CV", "DJ", "DZ", "EG", "ER", "ET", "GA", "GH",
      "GM", "GN", "GQ", "GW", "KE", "KM", "LR", "LS", "LY", "MA", "MG", "ML", "MR", "MU", "MW", "MZ", "NA", "NE",
      "NG", "RW", "SC", "SD", "SL", "SN", "SO", "SS", "ST", "SZ", "TD", "TG", "TN", "TZ", "UG", "ZA", "ZM", "ZW",
    ],
  },
  {
    name: "Latin America",
    codes: ["AR", "BO", "BR", "CL", "CO", "CR", "DO", "EC", "GT", "HN", "MX", "NI", "PA", "PE", "PY", "SV", "UY", "VE"],
  },
  { name: "Eastern Europe outside the EU", codes: ["AL", "AM", "AZ", "BA", "GE", "MD", "ME", "MK", "RS", "UA", "XK"] },
];

export const LOWER_PRICE_COUNTRIES: ReadonlySet<string> = new Set(LOWER_PRICE_REGIONS.flatMap((region) => region.codes));

/** Prices in a local currency instead of US dollars, GST included, by ISO code. */
export const LOCAL_PRICES: Record<string, { currency: string; symbol: string; prices: Record<PlanId, number> }> = {
  IN: { currency: "INR", symbol: "₹", prices: { "ai-included": 449, "own-key": 279 } },
};

/**
 * Where Paddle can't sell, from its list of unsupported countries
 * (developer.paddle.com/concepts/sell/supported-countries-locales, checked
 * 18 December 2026). AN and CS are retired codes Paddle still lists.
 */
export const PADDLE_UNSUPPORTED: ReadonlySet<string> = new Set([
  "AF", "AN", "AQ", "BY", "CD", "CF", "CS", "CU", "HT", "IR", "KP", "LY", "ML", "MM", "NI", "RU", "SD", "SO", "SS", "SY", "VE", "YE", "ZW",
]);

export type PriceOverride = { country_codes: string[]; unit_price: { amount: string; currency_code: string } };

/**
 * A plan's Paddle price overrides: the lower US dollar price in the
 * lower-price countries Paddle sells to, and each local-currency price. Paddle
 * takes amounts as strings in the currency's smallest unit.
 */
export function paddleOverrides(plan: PlanId): PriceOverride[] {
  const lower = [...LOWER_PRICE_COUNTRIES].filter((code) => !PADDLE_UNSUPPORTED.has(code) && !LOCAL_PRICES[code]).sort();
  return [
    { country_codes: lower, unit_price: { amount: String(PLANS[plan].lowerPrice * 100), currency_code: "USD" } },
    ...Object.entries(LOCAL_PRICES).map(([code, local]) => ({
      country_codes: [code],
      unit_price: { amount: String(local.prices[plan] * 100), currency_code: local.currency },
    })),
  ];
}

/** "South Asia, Southeast Asia, … and Eastern Europe outside the EU". */
export const lowerPriceRegionList = () => {
  const names = LOWER_PRICE_REGIONS.map((region) => region.name);
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};
