import { describe, expect, it } from "vitest";
import { postingRules } from "@/lib/cv/analyze";
import { eligibility, eligibilityHeading, type EligibilityInput } from "@/lib/eligibility";
import { COUNTRY_LIST, locationCountries } from "@/lib/jobs";

const country = (name: string) => COUNTRY_LIST.find((entry) => entry.name === name)!;
const pakistan = country("Pakistan");
const unitedStates = country("United States");
const unitedKingdom = country("United Kingdom");
const germany = country("Germany");
const argentina = country("Argentina");

/** A role, with the rules read from its ad the way the job page reads them. */
const role = ({ title = "Senior Engineer", location = "Remote", companyRegion = null, ad = "" }: { title?: string; location?: string; companyRegion?: string | null; ad?: string }): EligibilityInput => ({
  title,
  location,
  locations: [location],
  companyName: "Acme",
  companyRegion,
  rules: postingRules(ad, 8),
});

// Each case is from a real ad, checked in December 2026.
describe("can you apply from where you live", () => {
  it("answers from a location that names countries", () => {
    expect(eligibility(role({ location: "Remote - USA" }), unitedStates).answer).toBe("yes");
    const no = eligibility(role({ location: "Remote - USA" }), pakistan);
    expect(no).toMatchObject({ answer: "no", reason: "It hires in the United States.", location: "Remote - USA" });
  });

  it("reads a plain Remote role's ad: US residents only", () => {
    const teamsnap = role({
      companyRegion: "worldwide",
      ad: "TeamSnap is a fully remote company, so you'll need to be comfortable working with people in other time zones. We can only hire permanent US residents at this time.",
    });
    expect(eligibility(teamsnap, pakistan)).toMatchObject({
      answer: "unlikely",
      quotes: ["We can only hire permanent US residents at this time."],
    });
    expect(eligibility(teamsnap, unitedStates).answer).toBe("yes");
  });

  it("reads 'remote within' and 'located in the U.S.'", () => {
    expect(eligibility(role({ ad: "Location: This role is remote within the United States." }), argentina).answer).toBe("unlikely");
    expect(eligibility(role({ ad: "This is an all-remote team and we're looking for someone located in the U.S. with no preference for time zone." }), unitedStates).answer).toBe("yes");
  });

  it("takes a place in the title as a rule", () => {
    expect(eligibility(role({ title: "Solutions Architect (Singapore)", companyRegion: "worldwide" }), pakistan)).toMatchObject({
      answer: "unlikely",
      reason: "The job title says Singapore.",
    });
    expect(eligibility(role({ title: "Account Executive, UK & Ireland", location: "EMEA Remote" }), unitedKingdom).answer).toBe("yes");
  });

  it("doesn't read the hours in a title as a place", () => {
    expect(eligibility(role({ title: "GTM Systems Manager (US Shift)", location: "Remote, India" }), country("India")).answer).toBe("yes");
    expect(eligibility(role({ title: "Staff Engineer (PST)", companyRegion: "worldwide" }), pakistan).answer).toBe("likely");
  });

  it("lets '… only' outweigh a pointer to another posting", () => {
    const sre = role({
      title: "Site Reliability Engineer — UK",
      ad: "Please note: This position is open to candidates based in the United Kingdom only. Candidates based in the United States or Canada can apply to this posting: Site Reliability Engineer — AMER.",
    });
    expect(eligibility(sre, unitedKingdom).answer).toBe("yes");
    expect(eligibility(sre, argentina).answer).toBe("unlikely");
    expect(eligibility(sre, germany).answer).toBe("unlikely");
  });

  it("says yes when the ad names the country inside a region", () => {
    const amer = role({ location: "Remote, North America", ad: "This position is 100% remote and will be based in the United States and/or Canada." });
    expect(eligibility(amer, unitedStates)).toMatchObject({ answer: "yes", reason: "The ad names the United States." });
  });

  it("counts an open-worldwide location, and a plain Remote at a company that hires worldwide", () => {
    const canonical = role({
      location: "Home based - Worldwide",
      ad: "The company is a pioneer of global distributed collaboration, with 1000+ colleagues in 70+ countries and very few roles based in offices.",
    });
    // The sentence about the company is neither a rule nor worth quoting.
    expect(eligibility(canonical, pakistan)).toMatchObject({ answer: "yes", quotes: [] });
    expect(eligibility(role({ companyRegion: "worldwide" }), pakistan)).toMatchObject({
      answer: "likely",
      reason: "The location only says Remote, and Acme hires worldwide.",
    });
  });

  it("says it can't tell, and quotes what to check", () => {
    const fingerprint = role({
      ad: "Due to regulatory and security reasons, there’s a small number of countries where we cannot have Fingerprint teammates based. Fingerprint teammates need to be authorized to work from their home location.",
    });
    const result = eligibility(fingerprint, pakistan);
    expect(result.answer).toBe("unclear");
    expect(result.quotes).toHaveLength(2);
  });

  it("ignores 'join us' and hyphenated 'based'", () => {
    expect(eligibility(role({ companyRegion: "worldwide", ad: "Living in a great city? Join us and help us grow." }), pakistan).answer).toBe("likely");
    expect(postingRules("Helpful, but not required: experience with usage-based or consumption models.")).toEqual([]);
  });

  it("reads ANZ as Australia and New Zealand", () => {
    expect(eligibility(role({ title: "Account Executive - ANZ", location: "ANZ Remote" }), pakistan).answer).toBe("unlikely");
  });

  it("words the heading", () => {
    expect(eligibilityHeading("unlikely", "United States")).toBe("Probably not open to people in the United States");
    expect(eligibilityHeading("yes", "Pakistan")).toBe("Open to people in Pakistan");
  });
});

describe("country names in locations", () => {
  it("reads U.K. with its dots", () => {
    expect(locationCountries("U.K. Remote")).toEqual(["United Kingdom"]);
  });
});
