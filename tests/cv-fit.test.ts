import { describe, expect, it } from "vitest";
import { compareWithRole } from "@/lib/cv/analyze";
import { cvCountry, cvYears, whereNote, yearsNote } from "@/lib/cv/fit";
import { findSkills } from "@/lib/cv/skills";
import { starterCv, type CvData } from "@/lib/cv-maker/model";
import { jobText } from "@/lib/cv-maker/tailor";
import { postingLines, postingText } from "@/lib/data/job-boards/sanitize";

const names = (text: string) => findSkills(text).map((skill) => skill.name);

// Each case is a line from a real posting or CV that Match my CV got wrong.
describe("skills in their other forms", () => {
  it("counts what a CV says in other words", () => {
    expect(names("I mentored 4 engineers through code review")).toContain("Mentoring");
    expect(names("Led a design system (Tailwind, Radix) adopted by 12 squads")).toContain("Design systems");
    expect(names("Responsible for the checkout flow and its A/B tests")).toContain("A/B testing");
  });

  it("doesn't find skills that aren't there", () => {
    expect(names("Software Engineer, Embedded Finance")).not.toContain("Embedded systems");
    expect(names("Keep the documentation up to date")).not.toContain("Technical writing");
    expect(names("Meet people at networking events")).not.toContain("Networking");
    expect(names("You will design systems that scale")).not.toContain("Design systems");
  });

  it("keeps React Native apart from React", () => {
    expect(names("Software Engineer II - React Native")).toEqual(["React Native"]);
    expect(names("React and React Native")).toEqual(expect.arrayContaining(["React", "React Native"]));
  });
});

describe("requirement lines", () => {
  it("leaves out years that are about the company", () => {
    const role = `For 15 years building one of the most modern and globally accessible financial infrastructure platforms in the industry, built to advance an open, global financial system.
Sabbatical after 7 years at Seeq.
5+ years of experience building and operating high-scale production systems.`;
    expect(compareWithRole("", role, { company: "Seeq" }).years).toEqual(["5+ years of experience building and operating high-scale production systems"]);
  });

  it("keeps years that read as a requirement", () => {
    const role = "5+ years building production backend systems or APIs where latency matters.\n6+ years for Staff, 10+ years for Principal.";
    expect(compareWithRole("", role).years).toEqual(["5+ years building production backend systems or APIs where latency matters", "6+ years for Staff, 10+ years for Principal"]);
  });

  it("leaves out pay bands by place, and doesn't split at abbreviations", () => {
    const role = `Based in Colorado, Hawaii or Illinois: $175,120 - $218,900.
Based in Washington D.C. (outside the city): $190,000.
Applicants must be authorized to work in the U.S. without sponsorship now or in the future.`;
    expect(compareWithRole("", role).constraints).toEqual(["Applicants must be authorized to work in the U.S. without sponsorship now or in the future."]);
  });
});

describe("posting text", () => {
  it("keeps a sentence whole across abbreviations before matching", () => {
    const text = "Based in Washington D.C., Washington D.C. area, or Maryland: $185,440 - $231,800.\nYou must be located in the U.S. and able to overlap with EST.";
    expect(jobText(text).split("\n")).toHaveLength(2);
    expect(compareWithRole("", jobText(text)).constraints).toEqual(["You must be located in the U.S. and able to overlap with EST."]);
  });

  it("gives characters back, not HTML codes", () => {
    expect(postingLines("<p>identity &amp; security</p><p>R&amp;amp;D</p>")).toBe("identity & security\nR&D");
    expect(postingText("<p>Don&#8217;t &lt;wait&gt;</p>")).toBe("Don’t <wait>");
  });
});

function cv(location: string, roles: { start: string; end: string; current?: boolean }[] = []): CvData {
  const data = starterCv("Ayesha Khan", "ayesha@example.com");
  data.basics.location = location;
  const experience = data.sections.find((section) => section.type === "experience");
  if (experience?.type === "experience") {
    experience.items = roles.map((role, index) => ({
      id: `e${index}`,
      role: "Engineer",
      organisation: "Acme",
      location: "",
      start: role.start,
      end: role.end,
      current: role.current ?? false,
      bullets: [],
    }));
  }
  return data;
}

describe("the role against the person", () => {
  it("reads the country from the CV's location", () => {
    expect(cvCountry(cv("Karachi, Pakistan"))?.name).toBe("Pakistan");
    expect(cvCountry(cv("Austin, TX"))?.name).toBe("United States");
    expect(cvCountry(cv(""))).toBeNull();
  });

  it("says when a role doesn't hire where the person lives", () => {
    expect(whereNote(cv("Karachi, Pakistan"), { location: "Remote - US", locations: [] })).toEqual({
      tone: "blocker",
      text: "This role hires in the United States; your CV says you live in Pakistan.",
    });
    expect(whereNote(cv("Karachi, Pakistan"), { location: "Remote - APAC", locations: [] })?.tone).toBe("ok");
    expect(whereNote(cv("Karachi, Pakistan"), { location: "Anywhere", locations: [] })?.tone).toBe("ok");
    // A location that says nothing about where: nothing to say.
    expect(whereNote(cv("Karachi, Pakistan"), { location: "Remote", locations: [] })).toBeNull();
  });

  it("counts years of work once where roles overlap", () => {
    const now = Date.UTC(2026, 11, 1);
    const data = cv("", [
      { start: "Jan 2020", end: "Dec 2022" },
      { start: "Jun 2022", end: "", current: true },
    ]);
    expect(cvYears(data, now)).toBeCloseTo(6.9, 0);
    expect(cvYears(cv(""), now)).toBeNull();
  });

  it("compares the years asked for with the CV's", () => {
    const now = Date.UTC(2026, 11, 1);
    const junior = cv("", [{ start: "2024", end: "Present" }]);
    expect(yearsNote(junior, ["5+ years of experience with React"], now)).toEqual({
      tone: "check",
      text: "The posting asks for 5+ years; your CV shows about 2 years.",
    });
    expect(yearsNote(junior, ["0-2 years of work experience"], now)).toBeNull();
  });
});
