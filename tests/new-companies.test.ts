import { describe, expect, it } from "vitest";
import { newCompanyProfiles } from "@/lib/data/new-companies";
import { cleanName, guesses, hnCandidate, looksLike, namesMatch, timesNamed, websiteFromBoard } from "../scripts/find-new-companies.mts";

// Each case is from a real "Who is hiring" post or job board.
describe("Hacker News posts", () => {
  it("reads the company, its website and its board from a remote post", () => {
    const post =
      'Acme Robotics (YC W21) | Senior Backend Engineer | REMOTE (US/EU) | Full-time<p>We build robots. <a href="https:&#x2F;&#x2F;www.acme.dev&#x2F;about">https://acme.dev</a> Apply: <a href="https:&#x2F;&#x2F;jobs.ashbyhq.com&#x2F;acme">jobs.ashbyhq.com/acme</a>';
    expect(hnCandidate(post)).toEqual({ name: "Acme Robotics", website: "https://acme.dev", boards: [{ provider: "ashby", token: "acme" }], source: "hacker-news" });
  });

  it("cleans up names as posts write them", () => {
    expect(cleanName("Mastra YC'25")).toBe("Mastra");
    expect(cleanName("Acme (YC W21)")).toBe("Acme");
    expect(cleanName("Keyfactor, Inc.")).toBe("Keyfactor");
    expect(cleanName("Oscilar.com")).toBe("Oscilar");
    expect(cleanName("Horizon3.ai")).toBe("Horizon3.ai");
    expect(hnCandidate("LiveKit| Senior Engineer | Remote")?.name).toBe("LiveKit");
  });

  it("only takes a website that looks like the company's", () => {
    const post = 'GiveDirectly | REMOTE<p><a href="https:&#x2F;&#x2F;perfectwiki.page&#x2F;x">wiki</a> <a href="https:&#x2F;&#x2F;www.givedirectly.org">site</a>';
    expect(hnCandidate(post)?.website).toBe("https://givedirectly.org");
    expect(hnCandidate('Tether | REMOTE<p><a href="https:&#x2F;&#x2F;careers.tether.io&#x2F;">jobs</a>')?.website).toBe("https://tether.io");
  });

  it("skips posts that aren't remote", () => {
    expect(hnCandidate("Acme | Engineer | ONSITE in Berlin<p>No remote.")).toBeNull();
    expect(hnCandidate("Acme | Engineer | Berlin | Not remote")).toBeNull();
  });

  it("doesn't take a job board or a social site for the website", () => {
    const post = 'Acme | REMOTE<p><a href="https:&#x2F;&#x2F;www.linkedin.com&#x2F;company&#x2F;acme">LinkedIn</a> <a href="https:&#x2F;&#x2F;boards.greenhouse.io&#x2F;acme">Jobs</a>';
    expect(hnCandidate(post)).toMatchObject({ website: "", boards: [{ provider: "greenhouse", token: "acme" }] });
  });
});

describe("telling a board is the company's", () => {
  it("needs the exact name for a guessed board, legal suffixes aside", () => {
    expect(namesMatch("Keyfactor, Inc.", "Keyfactor", false)).toBe(true);
    expect(namesMatch("Pulse Healthcare", "Pulse", false)).toBe(false);
    // A board the company's own post links to may add words.
    expect(namesMatch("Acme Robotics", "Acme", true)).toBe(true);
  });

  it("doesn't take an investor's board of many companies for the company's own", () => {
    expect(looksLike("Pear-VC", "Phaselaw", "https://phaselaw.com")).toBe(false);
    expect(looksLike("acme", "Acme Robotics", "")).toBe(true);
    expect(looksLike("getacme", "Acme", "https://getacme.io")).toBe(true);
  });

  it("counts the name only as a word of its own", () => {
    expect(timesNamed({ text: "A driver for River. river rivers" }, "River")).toBe(2);
    expect(timesNamed({ text: "Horizon3.ai is hiring at Horizon3.ai" }, "Horizon3.ai")).toBe(2);
  });

  it("finds the website where a board hosts its job pages on the company's domain", () => {
    const board = { jobs: [{ absolute_url: "https://job-boards.greenhouse.io/x/jobs/1" }, { absolute_url: "https://www.lattice.com/careers/jobs?gh_jid=2" }] };
    expect(websiteFromBoard(board, "Lattice")).toBe("https://lattice.com");
    expect(websiteFromBoard({ jobs: [{ absolute_url: "https://careers.parent.com/1" }] }, "Lattice")).toBe("");
  });

  it("guesses board tokens from the name", () => {
    expect(guesses("Nova Credit")).toEqual(["novacredit", "nova-credit"]);
    expect(guesses("JetBrains")).toEqual(["jetbrains"]);
    expect(guesses("AI")).toEqual([]);
  });
});

describe("new company profiles", () => {
  it("are marked as not on the list, with their board as the careers page", () => {
    const profiles = newCompanyProfiles();
    expect(new Set(profiles.map((profile) => profile.slug)).size).toBe(profiles.length);
    for (const profile of profiles) {
      expect(profile.unlisted).toBe(true);
      expect(profile.region).toBe("other");
      expect(profile.careersUrl).toMatch(/^https:\/\//);
      expect(profile.blurb.length).toBeLessThanOrEqual(201);
    }
  });
});
