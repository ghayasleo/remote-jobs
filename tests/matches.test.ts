import { describe, expect, it } from "vitest";
import { starterCv, type CvData } from "@/lib/cv-maker/model";
import type { OpenRoles } from "@/lib/data/job-boards/open-roles";
import type { Role } from "@/lib/data/job-boards/providers";
import { jobCategory, type JobListing } from "@/lib/jobs";
import { listNames, matchJob, postingClosed, rankMatches, roleProfileFrom, seekerFrom, skillsReason, type RoleProfile } from "@/lib/matches/model";

const NOW = Date.parse("2026-12-15T12:00:00Z");

function cv({ headline = "Frontend Engineer", location = "Lahore, Pakistan", skills = "React, TypeScript, Node.js, PostgreSQL, GraphQL" } = {}): CvData {
  const data = starterCv("Ayesha Khan", "ayesha@example.com");
  data.basics.headline = headline;
  data.basics.location = location;
  for (const section of data.sections) {
    if (section.type === "experience") {
      section.items = [
        { id: "e1", role: headline, organisation: "Acme", location: "", start: "Jan 2019", end: "", current: true, bullets: [{ id: "b1", text: "Built the checkout in React and TypeScript." }] },
      ];
    }
    if (section.type === "skills") section.groups = [{ id: "g1", label: "Skills", skills }];
  }
  return data;
}

function job(title: string, { location = "Remote", postedAt = "2026-12-14T09:00:00Z", id = title } = {}): JobListing {
  return {
    id,
    company: "acme",
    companyName: "Acme",
    domain: "acme.com",
    title,
    location,
    team: null,
    employmentType: null,
    salary: null,
    postedAt,
    category: jobCategory(title, null),
    companyRegion: "worldwide",
  };
}

const AD = `We're hiring a Frontend Engineer to build our web app in React and TypeScript.
You'll work with GraphQL APIs and our design system.
3+ years of experience with React.
Nice to have: Node.js, Kubernetes.`;

describe("role profiles", () => {
  it("keeps the skills, years and rules the ad names", () => {
    const profile = roleProfileFrom("Frontend Engineer", `${AD}\nYou must be based in the US.`, "Acme");
    expect(profile.skills.map((skill) => skill.name)).toEqual(expect.arrayContaining(["React", "TypeScript", "GraphQL"]));
    expect(profile.years).toEqual(["3+ years of experience with React"]);
    expect(profile.rules).toEqual(["You must be based in the US."]);
  });
});

describe("matching a CV to roles", () => {
  const profile = roleProfileFrom("Frontend Engineer", AD, "Acme");

  it("matches a role in the same line of work that asks for the CV's skills", () => {
    const match = matchJob(job("Frontend Engineer"), profile, seekerFrom(cv()), NOW);
    expect(match).not.toBeNull();
    expect(match!.found).toEqual(expect.arrayContaining(["React", "TypeScript", "GraphQL"]));
    expect(match!.where?.answer).toBe("likely");
    expect(match!.years?.tone).toBe("ok");
  });

  it("leaves out roles in another line of work, or that ask for other skills", () => {
    expect(matchJob(job("Product Designer"), profile, seekerFrom(cv()), NOW)).toBeNull();
    const backend = roleProfileFrom("Backend Engineer", "Go, Kafka, Kubernetes and Terraform. Go services on Kubernetes.", "Acme");
    expect(matchJob(job("Backend Engineer"), backend, seekerFrom(cv()), NOW)).toBeNull();
  });

  it("leaves out roles closed to where the CV says the person lives", () => {
    const usOnly = roleProfileFrom("Frontend Engineer", `${AD}\nYou must be based in the US.`, "Acme");
    expect(matchJob(job("Frontend Engineer"), usOnly, seekerFrom(cv()), NOW)).toBeNull();
    expect(matchJob(job("Frontend Engineer", { location: "Remote - US" }), profile, seekerFrom(cv()), NOW)).toBeNull();
    // Without a country on the CV, it can't tell, so it doesn't leave it out.
    expect(matchJob(job("Frontend Engineer", { location: "Remote - US" }), profile, seekerFrom(cv({ location: "" })), NOW)?.where).toBeNull();
  });

  it("ranks better fits first and skips roles not read yet", () => {
    const partial: RoleProfile = roleProfileFrom("Frontend Engineer", "React and Vue. Vue, Vue, Svelte, Angular and Ember.", "Acme");
    const jobs = [job("Frontend Engineer", { id: "partial" }), job("Frontend Engineer", { id: "strong" }), job("Frontend Engineer", { id: "unread" })];
    const profiles = new Map([
      ["acme/partial", partial],
      ["acme/strong", profile],
    ]);
    expect(rankMatches(jobs, profiles, seekerFrom(cv()), { now: NOW }).map((match) => match.job.id)).toEqual(["strong"]);
  });

  it("keeps a few roles per company", () => {
    const jobs = ["1", "2", "3", "4", "5"].map((id) => job("Frontend Engineer", { id }));
    const profiles = new Map(jobs.map((role) => [`acme/${role.id}`, profile]));
    expect(rankMatches(jobs, profiles, seekerFrom(cv()), { now: NOW })).toHaveLength(3);
  });

  it("says why in the CV's terms", () => {
    expect(listNames(["React"])).toBe("React");
    expect(listNames(["React", "TypeScript", "GraphQL"])).toBe("React, TypeScript and GraphQL");
    expect(skillsReason({ found: ["React", "TypeScript"], weighed: 5 })).toBe("Your CV shows React and TypeScript: 2 of the 5 skills the ad names most.");
    expect(skillsReason({ found: ["A", "B", "C", "D", "E", "F"], weighed: 12 })).toBe("Your CV shows A, B, C and D and 2 more: 6 of the 12 skills the ad names most.");
  });
});

describe("closed saved jobs", () => {
  const role = (id: string): Role => ({ id, title: "Engineer", location: "Remote", workplace: "remote", team: null, employmentType: null, salary: null, pay: null, url: "", postedAt: null });
  const board = (roles: Role[], total = roles.length, remote = roles.length): OpenRoles => ({
    provider: "greenhouse",
    providerLabel: "Greenhouse",
    boardUrl: "",
    total,
    remote,
    roles,
    fetchedAt: "",
  });

  it("is closed only when the board was read and the posting isn't on it", () => {
    expect(postingClosed(board([role("1"), role("2")]), "2")).toBe(false);
    expect(postingClosed(board([role("1")]), "2")).toBe(true);
    expect(postingClosed(undefined, "2")).toBeNull();
  });

  it("counts reposts folded into another posting as open", () => {
    expect(postingClosed(board([{ ...role("1"), duplicateIds: ["2"] }]), "2")).toBe(false);
  });

  it("can't tell when the board's list was cut short before every remote role", () => {
    // 400 kept of 900, all 400 remote: a missing remote role might be past the cut.
    const cut = board(Array.from({ length: 400 }, (_, index) => role(String(index))), 900, 450);
    expect(postingClosed(cut, "999")).toBeNull();
    // Every remote role fits in the list: a missing one is closed.
    const allRemote = board(Array.from({ length: 400 }, (_, index) => role(String(index))), 900, 30);
    expect(postingClosed(allRemote, "999")).toBe(true);
  });
});
