"use client";

import { CountrySelect } from "@/components/jobs/country-select";
import { track } from "@/lib/analytics/track";
import { eligibility, eligibilityHeading, type EligibilityAnswer, type EligibilityInput } from "@/lib/eligibility";
import { setHomeCountry, useHomeCountry } from "@/lib/home-country";
import { countryFromSlug } from "@/lib/jobs";
import { cn } from "@/lib/utils";

const TONE: Record<EligibilityAnswer, string> = {
  yes: "text-emerald-700 dark:text-emerald-400",
  likely: "text-emerald-700 dark:text-emerald-400",
  unlikely: "text-destructive",
  no: "text-destructive",
  unclear: "",
};

/**
 * "Can you apply from where you live?" on a job's page, free for everyone:
 * the answer for the visitor's country, why, and the ad's own words behind
 * it. The country is kept in this browser, so it's asked once.
 */
export function CanIApply({ job }: { job: EligibilityInput }) {
  const slug = useHomeCountry();
  const country = countryFromSlug(slug);
  const result = country ? eligibility(job, country) : null;

  const pick = (next: string) => {
    setHomeCountry(next);
    // Counts that the check is used; the country itself isn't sent.
    if (next) track("set_country", { from: "job" });
  };

  return (
    <section aria-labelledby="can-apply" className="mt-6 rounded-2xl border p-4 sm:p-5 dark:border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="can-apply" aria-live="polite" className={cn("font-semibold text-pretty", result && TONE[result.answer])}>
          {result && country ? eligibilityHeading(result.answer, country.name) : "Can you apply from where you live?"}
        </h2>
        <CountrySelect value={country ? slug : ""} onChange={pick} placeholder="Pick your country" locatedText={(name) => `Checking for ${name}`} />
      </div>
      {result ? (
        <div className="mt-1 grid gap-3 text-sm">
          <p className="text-muted-foreground">{result.reason}</p>
          <p>
            <span className="text-muted-foreground">Location: </span>
            {result.location}
          </p>
          {result.quotes.length > 0 && (
            <div className="grid gap-2">
              <p className="text-muted-foreground">From the ad:</p>
              {result.quotes.map((quote) => (
                <blockquote key={quote} className="border-l-2 pl-3 text-pretty text-foreground/85">
                  {quote}
                </blockquote>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">We read the location and the ad’s own rules about where you must live.</p>
      )}
    </section>
  );
}
