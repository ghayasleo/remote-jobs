import { COUNTRY_CODES } from "@/lib/country-codes";
import { LOCAL_PRICES, LOWER_PRICE_COUNTRIES, PADDLE_UNSUPPORTED, PLANS, type PlanId } from "./plans";

// The plans' prices (lib/plans.ts) and the lookups by the site's country
// names ("Pakistan"), for the Prices page.
export * from "./plans";

const CODE_BY_NAME = new Map(Object.entries(COUNTRY_CODES).map(([code, name]) => [name, code]));
const codeFor = (countryName: string | null | undefined) => (countryName ? CODE_BY_NAME.get(countryName) : undefined);

/** Whether the lower prices apply to one of the site's countries, by name ("Pakistan"). */
export const hasLowerPrice = (countryName: string | null | undefined) => LOWER_PRICE_COUNTRIES.has(codeFor(countryName) ?? "");

/** Whether the plans can be bought from this country (unknown counts as yes). */
export const canBuyFrom = (countryName: string | null | undefined) => !PADDLE_UNSUPPORTED.has(codeFor(countryName) ?? "");

/** A plan's monthly price in US dollars for someone in this country (standard when unknown). */
export const priceFor = (plan: PlanId, countryName?: string | null) =>
  hasLowerPrice(countryName) ? PLANS[plan].lowerPrice : PLANS[plan].price;

/** A plan's monthly price as shown for this country: "$9", "$5" or "₹449". */
export function priceLabel(plan: PlanId, countryName?: string | null) {
  const local = LOCAL_PRICES[codeFor(countryName) ?? ""];
  return local ? `${local.symbol}${local.prices[plan]}` : `$${priceFor(plan, countryName)}`;
}
