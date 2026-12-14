import { describe, expect, it } from "vitest";
import { strictSchema } from "@/lib/ai/generate";
import { TailorAnswer, applyRewrite, cleanAnalysis, tailorPrompt, type TailorAnswer as Answer } from "@/lib/cv-maker/ai-tailor";
import { starterCv, type CvData } from "@/lib/cv-maker/model";

function cv(): CvData {
  const data = starterCv("Ayesha Khan", "ayesha@example.com");
  data.basics.phone = "+92 300 1234567";
  data.basics.headline = "Frontend Engineer";
  data.basics.summary = "Frontend engineer who builds fast product pages.";
  data.basics.location = "Lahore, Pakistan";
  for (const section of data.sections) {
    if (section.type === "experience") {
      section.items = [
        {
          id: "e1",
          role: "Senior Frontend Engineer",
          organisation: "Acme",
          location: "Remote",
          start: "Jan 2022",
          end: "",
          current: true,
          bullets: [
            { id: "b1", text: "Cut median page load from 3.1s to 1.8s by moving product pages to React Server Components." },
            { id: "b2", text: "Mentored 4 engineers through code review and pairing." },
          ],
        },
      ];
    }
    if (section.type === "skills") section.groups = [{ id: "g1", label: "Frameworks", skills: "React, Next.js, Tailwind CSS" }];
  }
  return data;
}

const answer = (overrides: Partial<Answer> = {}): Answer => ({
  fit: { summary: "Strong on React performance.", mustHaves: [], eligibility: [] },
  headline: "Frontend Engineer",
  summary: "Frontend engineer who builds fast product pages.",
  bullets: [],
  skillGroups: [],
  ...overrides,
});

describe("applying an AI rewrite", () => {
  it("keeps a reworded line that only uses what the CV says", () => {
    const { data, changes, rejected } = applyRewrite(
      cv(),
      answer({ bullets: [{ id: "b1", text: "Moved product pages to React Server Components, cutting median load from 3.1s to 1.8s." }] }),
    );
    const bullet = data.sections.flatMap((section) => (section.type === "experience" ? section.items[0].bullets : []))[0];
    expect(bullet.text).toBe("Moved product pages to React Server Components, cutting median load from 3.1s to 1.8s.");
    expect(changes).toHaveLength(1);
    expect(changes[0].where).toBe("Senior Frontend Engineer, Acme");
    expect(rejected).toBe(0);
  });

  it("throws away a line that brings in a number or a skill the CV doesn't have", () => {
    const main = cv();
    const { data, changes, rejected } = applyRewrite(
      main,
      answer({
        bullets: [
          { id: "b1", text: "Cut median page load by 60% with React Server Components." },
          { id: "b2", text: "Mentored 4 engineers in Kubernetes and Go." },
        ],
      }),
    );
    expect(data.sections).toEqual(main.sections);
    expect(changes).toEqual([]);
    expect(rejected).toBe(2);
  });

  it("won't move a figure from one line into another", () => {
    const { rejected } = applyRewrite(cv(), answer({ bullets: [{ id: "b2", text: "Mentored 4 engineers and cut load to 1.8s." }] }));
    expect(rejected).toBe(1);
  });

  it("ignores ids that aren't in the CV", () => {
    const { changes, rejected } = applyRewrite(cv(), answer({ bullets: [{ id: "nope", text: "Invented line." }] }));
    expect(changes).toEqual([]);
    expect(rejected).toBe(0);
  });

  it("reorders skills, but never adds or drops one", () => {
    const reordered = applyRewrite(cv(), answer({ skillGroups: [{ id: "g1", skills: ["Next.js", "React", "Tailwind CSS"] }] }));
    expect(reordered.changes).toEqual([{ where: "Skills: Frameworks", before: "React, Next.js, Tailwind CSS", after: "Next.js, React, Tailwind CSS", kind: "skills" }]);
    const added = applyRewrite(cv(), answer({ skillGroups: [{ id: "g1", skills: ["Next.js", "React", "Tailwind CSS", "Vue"] }] }));
    expect(added.changes).toEqual([]);
    expect(added.rejected).toBe(1);
  });

  it("never lets a rewrite claim more responsibility than the line did", () => {
    const inflated = applyRewrite(cv(), answer({ bullets: [{ id: "b2", text: "Led 4 engineers through code review and pairing." }] }));
    expect(inflated.changes).toEqual([]);
    expect(inflated.rejected).toBe(1);
    const managed = applyRewrite(cv(), answer({ bullets: [{ id: "b1", text: "Managed the move of product pages to React Server Components, cutting median load from 3.1s to 1.8s." }] }));
    expect(managed.rejected).toBe(1);
    // Rewording that claims nothing new still stands.
    const plain = applyRewrite(cv(), answer({ bullets: [{ id: "b2", text: "Mentored 4 engineers with code review and pairing." }] }));
    expect(plain.changes).toHaveLength(1);
  });

  it("lets the headline use a claim the CV already makes elsewhere", () => {
    const data = cv();
    const experience = data.sections[0];
    if (experience.type === "experience") experience.items[0].bullets[1].text = "Led 4 engineers through code review and pairing.";
    const { changes, rejected } = applyRewrite(data, answer({ headline: "Frontend Engineer who led a team of 4" }));
    expect(rejected).toBe(0);
    expect(changes[0]).toMatchObject({ kind: "headline" });
  });

  it("keeps how many rewrites were thrown away with the fit", () => {
    expect(cleanAnalysis({ summary: "s", mustHaves: [], eligibility: [], model: "claude-sonnet-5-5", rejected: 2 })?.rejected).toBe(2);
    expect(cleanAnalysis({ summary: "s", mustHaves: [], eligibility: [], model: "claude-sonnet-5-5" })?.rejected).toBe(0);
  });

  it("checks the headline and summary the same way", () => {
    const { data, rejected } = applyRewrite(cv(), answer({ headline: "Frontend and Kubernetes Engineer", summary: "Frontend engineer with 10 years of React." }));
    expect(data.basics.headline).toBe("Frontend Engineer");
    expect(data.basics.summary).toBe("Frontend engineer who builds fast product pages.");
    expect(rejected).toBe(2);
  });
});

describe("what's sent to the model", () => {
  it("leaves out the name, email and phone", () => {
    const prompt = tailorPrompt(cv(), { title: "Frontend Engineer", companyName: "Beta", text: "We want React." });
    expect(prompt).not.toContain("Ayesha");
    expect(prompt).not.toContain("ayesha@example.com");
    expect(prompt).not.toContain("1234567");
    expect(prompt).toContain('"id": "b1"');
    expect(prompt).toContain("<posting>\nWe want React.\n</posting>");
  });
});

describe("the answer's shape", () => {
  it("is strict: every property required, nothing else allowed", () => {
    const schema = strictSchema(TailorAnswer) as { required: string[]; additionalProperties: boolean; properties: Record<string, { required?: string[] }> };
    expect(schema.required).toEqual(["fit", "headline", "summary", "bullets", "skillGroups"]);
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.fit.required).toEqual(["summary", "mustHaves", "eligibility"]);
    expect(JSON.stringify(schema)).not.toContain("$schema");
  });

  it("reads a stored analysis back, cut to size", () => {
    expect(cleanAnalysis({ summary: "x".repeat(900), mustHaves: [], eligibility: [], model: "claude-opus-5-5" })?.summary).toHaveLength(600);
    expect(cleanAnalysis({ nope: true })).toBeNull();
  });
});
