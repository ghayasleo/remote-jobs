import { describe, expect, it } from "vitest";
import type { CvChange } from "@/lib/cv-maker/ai-tailor";
import { applyChange, changeKind, changeState, wordDiff } from "@/lib/cv-maker/changes";
import { starterCv, type CvData } from "@/lib/cv-maker/model";

function copy(): CvData {
  const data = starterCv("Ayesha Khan", "ayesha@example.com");
  data.basics.headline = "Frontend Engineer, React performance";
  for (const section of data.sections) {
    if (section.type === "experience") {
      section.items = [
        {
          id: "e1",
          role: "Frontend Engineer",
          organisation: "Acme",
          location: "",
          start: "Jan 2022",
          end: "",
          current: true,
          bullets: [{ id: "x1", text: "Cut median page load from 3.1s to 1.8s with React Server Components." }],
        },
      ];
    }
    // The copy also moved the skills the job wants first.
    if (section.type === "skills") section.groups = [{ id: "g9", label: "Frameworks", skills: "Next.js, React, Tailwind CSS" }];
  }
  return data;
}

const bullet: CvChange = {
  where: "Frontend Engineer, Acme",
  before: "Moved product pages to React Server Components, cutting median load from 3.1s to 1.8s.",
  after: "Cut median page load from 3.1s to 1.8s with React Server Components.",
  kind: "bullet",
};
const headline: CvChange = { where: "Headline", before: "Frontend Engineer", after: "Frontend Engineer, React performance" };
const skills: CvChange = { where: "Skills: Frameworks", before: "React, Next.js, Tailwind CSS", after: "Next.js, React, Tailwind CSS" };

describe("what the AI changed", () => {
  it("tells changes apart, including ones saved before they said their kind", () => {
    expect(changeKind(headline)).toBe("headline");
    expect(changeKind(skills)).toBe("skills");
    expect(changeKind({ where: "Frontend Engineer, Acme", before: "a", after: "b" })).toBe("bullet");
  });

  it("undoes a change and restores it", () => {
    const data = copy();
    expect(changeState(data, bullet)).toBe("applied");
    expect(applyChange(data, bullet, "before")).toBe(true);
    expect(changeState(data, bullet)).toBe("undone");
    expect(data.sections[0].type === "experience" && data.sections[0].items[0].bullets[0].text).toBe(bullet.before);
    expect(applyChange(data, bullet, "after")).toBe(true);
    expect(changeState(data, bullet)).toBe("applied");
  });

  it("leaves a line the person has edited since alone", () => {
    const data = copy();
    data.basics.headline = "Frontend Engineer (my own words)";
    expect(changeState(data, headline)).toBe("edited");
    expect(applyChange(data, headline, "before")).toBe(false);
    expect(data.basics.headline).toBe("Frontend Engineer (my own words)");
  });

  it("finds skills in any order", () => {
    const data = copy();
    expect(changeState(data, skills)).toBe("applied");
    applyChange(data, skills, "before");
    expect(data.sections.find((section) => section.type === "skills")).toMatchObject({ groups: [{ skills: "React, Next.js, Tailwind CSS" }] });
    expect(changeState(data, skills)).toBe("undone");
  });

  it("marks the words a rewrite removed and added", () => {
    const { parts, kept } = wordDiff("Built the checkout in React.", "Built the React checkout.");
    expect(parts.filter((part) => part.kind === "removed").map((part) => part.text.trim())).toEqual(["checkout in React."]);
    expect(parts.filter((part) => part.kind === "added").map((part) => part.text.trim())).toEqual(["React checkout."]);
    expect(kept).toBeCloseTo(0.4);
    expect(wordDiff("Same line.", "Same line.")).toEqual({ parts: [{ kind: "same", text: "Same line." }], kept: 1 });
  });
});
