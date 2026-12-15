"use client";

import { CountrySelect } from "@/components/jobs/country-select";
import { surface } from "@/components/ui/surface";
import { CREDITS_MODEL_LABEL } from "@/lib/ai/credits-model";
import { PROVIDERS } from "@/lib/ai/key-format";
import { track } from "@/lib/analytics/track";
import { setHomeCountry, useHomeCountry } from "@/lib/home-country";
import { countryFromSlug } from "@/lib/jobs";
import { FREE_TAILORED, PLANS, TAILORED_PER_MONTH, hasLowerPrice, lowerPriceRegionList, priceFor, type PlanId } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const providers = Object.values(PROVIDERS).map((provider) => provider.label);
const providerList = `${providers.slice(0, -1).join(", ")} or ${providers.at(-1)}`;

// What both plans add besides tailoring (lib/matches/).
const EXTRAS = [
  "A list of open jobs that fit your CV, with why, updated every hour",
  "A notification within the hour when a matching job opens",
  "A notice when a job you saved closes",
];

const DETAILS: Record<PlanId, { summary: string; points: string[] }> = {
  "ai-included": {
    summary: `${TAILORED_PER_MONTH} tailored CVs a month. No API key needed.`,
    points: [
      `Tailoring by ${CREDITS_MODEL_LABEL}`,
      `Add your own AI key any time for more. It doesn’t use your ${TAILORED_PER_MONTH}.`,
      ...EXTRAS,
    ],
  },
  "own-key": {
    summary: "Tailoring runs on your own API key, so your AI provider bills you, usually a few cents a CV.",
    points: ["No monthly limit on tailored CVs", `A key from ${providerList}`, ...EXTRAS],
  },
};

/**
 * The two paid plans with prices for the visitor's country, picked once and
 * kept in this browser, as on job pages. Without one, the standard prices.
 */
export function PricingView() {
  const slug = useHomeCountry();
  const country = countryFromSlug(slug);
  const lower = hasLowerPrice(country?.name);

  const pick = (next: string) => {
    setHomeCountry(next);
    // Counts that prices are looked up by country; the country itself isn't sent.
    if (next) track("set_country", { from: "pricing" });
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <CountrySelect value={country ? slug : ""} onChange={pick} placeholder="Pick your country" locatedText={(name) => `Prices for ${name}`} />
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {!country ? "To see your price." : lower ? `Lower prices for ${country.name}.` : `Prices for ${country.name}.`}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(PLANS) as PlanId[]).map((plan) => (
          <section key={plan} aria-labelledby={`plan-${plan}`} className={cn(surface, "grid content-start gap-4 p-5 sm:p-6")}>
            <div>
              <h2 id={`plan-${plan}`} className="font-semibold">
                {PLANS[plan].name}
              </h2>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tracking-[-0.03em] tabular-nums">${priceFor(plan, country?.name)}</span>
                <span className="text-sm text-muted-foreground">a month</span>
              </p>
              <p className="mt-2 text-sm text-pretty text-foreground/85">{DETAILS[plan].summary}</p>
            </div>
            <ul className="grid gap-2 border-t pt-4 text-sm">
              {DETAILS[plan].points.map((point) => (
                <li key={point} className="text-pretty">
                  {point}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
        <dt className="font-semibold">Free</dt>
        <dd className="text-pretty text-muted-foreground">
          With an account: make, import and download CVs, Match my CV on any job, and {FREE_TAILORED} tailored CV with{" "}
          {CREDITS_MODEL_LABEL}.
        </dd>
        <dt className="font-semibold">A tailored CV</dt>
        <dd className="text-pretty text-muted-foreground">
          Your CV rewritten for one job. Matching your CV to a job, undoing a change and editing by hand don’t count, and
          nor does a tailoring that fails.
        </dd>
        <dt className="font-semibold">Renews</dt>
        <dd className="text-pretty text-muted-foreground">On the 1st of each month. Unused tailored CVs don’t carry over.</dd>
        <dt className="font-semibold">Lower prices</dt>
        <dd className="text-pretty text-muted-foreground">
          ${PLANS["ai-included"].lowerPrice} and ${PLANS["own-key"].lowerPrice} a month in {lowerPriceRegionList()}.
        </dd>
        <dt className="font-semibold">Currency</dt>
        <dd className="text-pretty text-muted-foreground">US dollars.</dd>
      </dl>
    </div>
  );
}
