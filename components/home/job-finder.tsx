"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import type { JobCategory } from "@/lib/jobs";
import { countryForTimeZone } from "@/lib/time-zone-country";
import { cn } from "@/lib/utils";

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

/** One tappable word in the sentence: the phone's own picker under a word that reads like the rest. */
function Pick({ label, name, value, onChange, children, word }: { label: string; name: string; value: string; onChange: (value: string) => void; children: ReactNode; word: string }) {
  return (
    <span className="relative inline-flex cursor-pointer items-baseline gap-[0.12em] rounded-[0.3em] text-foreground underline decoration-primary decoration-[0.09em] underline-offset-[0.2em] transition-colors duration-150 hover:text-primary has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-4 has-[select:focus-visible]:outline-ring">
      {word}
      <ChevronDownIcon className="size-[0.62em] shrink-0 translate-y-[0.06em] self-center text-primary" strokeWidth={2.6} aria-hidden />
      <select
        aria-label={label}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 text-[16px]"
      >
        {children}
      </select>
    </span>
  );
}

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
        router.push(href());
      }}
    >
      <p className={cn("min-h-[2lh] text-[clamp(1.4rem,3vw,2.1rem)] leading-[1.35] font-semibold tracking-[-0.025em] text-pretty text-muted-foreground", centered && "text-center text-balance")}>
        Show me{" "}
        <Pick label="Kind of work" name="category" value={kind} onChange={setKind} word={category ? KIND_WORDS[category.key as keyof typeof KIND_WORDS] : "all the"}>
          <option value="">all the jobs ({formatCount(countFor(country, ""))})</option>
          {finder.categories.map((entry) => (
            <option key={entry.key} value={entry.key}>
              {KIND_WORDS[entry.key as keyof typeof KIND_WORDS]} ({formatCount(countFor(country, entry.key))})
            </option>
          ))}
        </Pick>{" "}
        jobs <br className="hidden sm:inline" />I can do from{" "}
        <Pick label="Where you live" name="country" value={countrySlug} onChange={setPicked} word={country?.name ?? "your country"}>
          <option value="">Anywhere (no country filter)</option>
          {finder.countries.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.name} ({formatCount(countFor(entry))})
            </option>
          ))}
        </Pick>
        .
      </p>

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
