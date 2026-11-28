import { describe, expect, it } from "vitest";
import { COUNTRY_LIST } from "@/lib/jobs";
import { TIME_ZONE_COUNTRY_NAMES, countryForTimeZone } from "@/lib/time-zone-country";

describe("countryForTimeZone", () => {
  it("names only countries the site lists", () => {
    const listed = new Set(COUNTRY_LIST.map((country) => country.name));
    expect(TIME_ZONE_COUNTRY_NAMES.filter((name) => !listed.has(name))).toEqual([]);
  });

  it("maps zones, including country-wide prefixes", () => {
    expect(countryForTimeZone("Asia/Karachi")).toBe("Pakistan");
    expect(countryForTimeZone("America/Indiana/Indianapolis")).toBe("United States");
    expect(countryForTimeZone("America/Argentina/Cordoba")).toBe("Argentina");
    expect(countryForTimeZone("Australia/Sydney")).toBe("Australia");
    expect(countryForTimeZone("Europe/Kiev")).toBe("Ukraine");
  });

  it("says nothing for zones it doesn't know", () => {
    expect(countryForTimeZone("Antarctica/Troll")).toBeNull();
    expect(countryForTimeZone("")).toBeNull();
    expect(countryForTimeZone(undefined)).toBeNull();
  });
});
