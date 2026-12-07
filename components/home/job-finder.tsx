"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import { track } from "@/lib/analytics/track";
import { JOB_CATEGORIES, type JobCategory } from "@/lib/jobs";
import { countryForTimeZone } from "@/lib/time-zone-country";
import { cn } from "@/lib/utils";
import { SentencePicker, type PickerOption } from "./sentence-picker";

// How each kind of work reads inside the sentence ("Show me design jobs…").
const KIND_WORDS: Record<Exclude<JobCategory, "other">, string> = {
  engineering: "engineering",
  data: "data & AI",
  design: "design",
  product: "product",
  marketing: "marketing",
  sales: "sales",
  support: "customer support",
  operations: "operations",
};

const noop = () => () => {};
const deviceZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
};

/**
 * The hero's search, written as a sentence: "Show me [kind] jobs I can do
 * from [country]." The country starts as a guess from the device's time zone;
 * the button says how many open roles match before anyone presses it.
 */
export function JobFinder({ finder, totalJobs, centered = false }: { finder: HomeData["finder"]; totalJobs: number; centered?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  // Nothing to guess in prerendered HTML; in the browser, the time zone's country when we list it.
  const guessed = useSyncExternalStore(
    noop,
    () => finder.countries.find((country) => country.name === countryForTimeZone(deviceZone()))?.slug ?? "",
    () => "",
  );
  const countrySlug = picked ?? guessed;
  const country = finder.countries.find((entry) => entry.slug === countrySlug) ?? null;
  const category = finder.categories.find((entry) => entry.key === kind) ?? null;

  const countFor = (place: typeof country, key = kind) =>
    place ? (key ? (place.categories[key as JobCategory] ?? 0) : place.total) : key ? (finder.categories.find((entry) => entry.key === key)?.total ?? 0) : totalJobs;
  const count = countFor(country);

  const kindOptions: PickerOption[] = [
    { value: "", label: "All kinds of work", count: countFor(country, "") },
    ...finder.categories.map((entry) => ({ value: entry.key, label: JOB_CATEGORIES[entry.key as JobCategory], count: countFor(country, entry.key) })),
  ];
  const home = finder.countries.find((entry) => entry.slug === guessed);
  const countryOptions: PickerOption[] = [
    { value: "", label: "Anywhere", hint: "no country filter", count: countFor(null) },
    // The time zone's country first, then the rest A to Z.
    ...(home ? [{ value: home.slug, label: home.name, hint: "your time zone", count: countFor(home) }] : []),
    ...finder.countries.filter((entry) => entry !== home).map((entry) => ({ value: entry.slug, label: entry.name, count: countFor(entry) })),
  ];
  const everything = !country && !category;

  // Nothing of that kind open there right now: the country's other roles rather than an empty page.
  const widen = count === 0 && country !== null;
  const href = () => {
    const search = new URLSearchParams();
    if (kind && !widen) search.set("category", kind);
    if (country) search.set("country", country.slug);
    const query = search.toString();
    return query ? `/jobs?${query}` : "/jobs";
  };

  return (
    <form
      action="/jobs"
      method="get"
      aria-label="Find remote jobs"
      onSubmit={(event) => {
        event.preventDefault();
        track("job_search", { category: kind || "all", country: country?.slug });
        router.push(href());
      }}
    >
      <p className={cn("min-h-[2lh] text-[clamp(1.4rem,3vw,2.1rem)] leading-[1.35] font-semibold tracking-[-0.025em] text-pretty text-muted-foreground", centered && "text-center text-balance")}>
        Show me{" "}
        <SentencePicker
          label="Kind of work"
          word={category ? KIND_WORDS[category.key as keyof typeof KIND_WORDS] : "all the"}
          value={kind}
          options={kindOptions}
          onChange={setKind}
        />{" "}
        jobs <br className="hidden sm:inline" />I can do from{" "}
        <SentencePicker
          label="Where you live"
          word={country?.name ?? "your country"}
          value={countrySlug}
          options={countryOptions}
          onChange={setPicked}
          searchLabel="Search countries"
        />
        .
      </p>
      {/* What the form sends without JavaScript; with it, the router builds a cleaner address. */}
      <input type="hidden" name="category" value={kind} />
      <input type="hidden" name="country" value={countrySlug} />

      <div className={cn("mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-7", centered && "flex-col")}>
        <Button type="submit" className="h-12 rounded-full px-6 text-base">
          {widen
            ? `See all ${formatCount(country.total)} in ${country.name}`
            : everything
              ? `See all ${formatCount(count)} roles`
              : `See ${formatCount(count)} ${count === 1 ? "role" : "roles"}`}
          <ArrowRightIcon className="size-4" aria-hidden />
        </Button>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {widen
            ? `No ${category ? KIND_WORDS[category.key as keyof typeof KIND_WORDS] : ""} roles open there right now.`
            : country
              ? `Roles that name ${country.name}, its region, or anywhere.`
            : "Pick where you live to see only roles open to you."}
        </p>
      </div>
    </form>
  );
}
