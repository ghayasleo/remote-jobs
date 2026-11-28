"use client";

import { useState } from "react";
import Link from "next/link";
import { formatCount } from "@/lib/faq";
import { HairlineFigure, type Crop, type Place } from "./hairline-figure";

export type MapCountry = { slug: string; name: string; total: number; href: string; place: Place | null };

// The relief's drawing within its 400 × 320 frame, with room for its tallest pillars (they reach y 78).
const RELIEF_CROP: Crop = [14, 64, 372, 180];

/**
 * The countries tile's map and list, as one: the world as a relief of land
 * above the countries with the most roles. Pointing at a country in the list
 * (or tabbing to it) raises its land on the map; pointing at the map works too.
 */
export function CountryMap({ countries }: { countries: MapCountry[] }) {
  const [focus, setFocus] = useState<Place | null>(null);
  const top = countries[0]?.total ?? 1;
  const show = (place: Place | null) => () => setFocus(place);

  return (
    <>
      <HairlineFigure name="relief" crop={RELIEF_CROP} focus={focus} className="mt-5 w-full max-w-[32rem]" />
      <ol className="relative z-10 mt-2 grid gap-0.5" onPointerLeave={show(null)}>
        {countries.map((country, index) => (
          <li key={country.slug}>
            <Link
              href={country.href}
              onPointerEnter={show(country.place)}
              onFocus={show(country.place)}
              onBlur={show(null)}
              className="grid grid-cols-[1.25rem_minmax(0,8.5rem)_1fr_auto] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 dark:hover:bg-white/[0.05] dark:focus-visible:bg-white/[0.05] focus-visible:outline-none"
            >
              <span className="text-xs text-muted-foreground tabular-nums">{index + 1}</span>
              <span className="truncate font-medium">{country.name}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted dark:bg-white/[0.07]" aria-hidden>
                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(5, (country.total / top) * 100)}%` }} />
              </span>
              <span className="w-20 text-right text-sm text-muted-foreground tabular-nums">{formatCount(country.total)} roles</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
