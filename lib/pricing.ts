import { COUNTRY_CODES } from "@/lib/country-codes";

// The paid plan's prices. Making, importing and matching CVs are free for
// every account, along with FREE_TAILORED tailored CVs; the plans differ in
// what tailors a CV for a job after that. "AI included" uses the site's own AI (see
// lib/ai/credits.ts), a set number of tailored CVs a month. "Own AI key" uses
// the person's own key, billed by their AI provider. Prices are US dollars a
// month, lower where the same price takes a much bigger share of a salary.
// Paddle isn't set up yet: when it is, each plan gets one price with a country
// override for LOWER_PRICE_COUNTRIES, and Paddle's own list of countries it
// can't sell to applies on top of these.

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

const CODE_BY_NAME = new Map(Object.entries(COUNTRY_CODES).map(([code, name]) => [name, code]));

/** Whether the lower prices apply to one of the site's countries, by name ("Pakistan"). */
export const hasLowerPrice = (countryName: string | null | undefined) =>
  Boolean(countryName && LOWER_PRICE_COUNTRIES.has(CODE_BY_NAME.get(countryName) ?? ""));

/** A plan's monthly price in US dollars for someone in this country (standard when unknown). */
export const priceFor = (plan: PlanId, countryName?: string | null) =>
  hasLowerPrice(countryName) ? PLANS[plan].lowerPrice : PLANS[plan].price;

/** "South Asia, Southeast Asia, … and Eastern Europe outside the EU". */
export const lowerPriceRegionList = () => {
  const names = LOWER_PRICE_REGIONS.map((region) => region.name);
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};
