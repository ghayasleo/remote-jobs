import { describe, expect, it } from "vitest";
import { cvToLatex, esc, safeUrl, unsupportedCharacters } from "@/lib/cv-maker/latex";
import { cleanCvData, cvPlainText, plainText, starterCv, toggleBold, type CvData } from "@/lib/cv-maker/model";
import { cvSuggestions } from "@/lib/cv-maker/suggestions";
import { listItems, tailorCv } from "@/lib/cv-maker/tailor";

function sample(): CvData {
  const cv = starterCv("Ayesha Khan", "ayesha@example.com");
  cv.basics.headline = "Frontend Engineer";
  cv.basics.phone = "+92 300 1234567";
  cv.basics.location = "Lahore, Pakistan";
  cv.remote.timezone = "UTC+5";
  cv.remote.authorization = "Contractor, worldwide";
  const [experience, education, skills] = cv.sections;
  if (experience.type === "experience") {
    experience.items = [
      {
        id: "e1",
        role: "Frontend Engineer",
        organisation: "Acme",
        location: "Remote",
        start: "Jan 2022",
        end: "",
        current: true,
        bullets: [
          { id: "b1", text: "Wrote the onboarding docs for 30 new hires" },
          { id: "b2", text: "Cut load time 38% by moving React rendering to the server with Next.js" },
          { id: "b3", text: "Built the GraphQL gateway in TypeScript serving 2M requests a day" },
        ],
      },
    ];
  }
  if (education.type === "education") {
    education.items = [{ id: "d1", degree: "BS Computer Science", organisation: "LUMS", location: "", start: "2013", end: "2017", current: false, bullets: [] }];
  }
  if (skills.type === "skills") skills.groups = [{ id: "g1", label: "Tools", skills: "Python, React, AWS, TypeScript" }];
  return cv;
}

describe("LaTeX output", () => {
  it("escapes everything a person types, so it can't become a command", () => {
    expect(esc("50% of R&D_ops #1 {x} $5 ~ ^ \\input{secret}")).toBe(
      "50\\% of R\\&D\\_ops \\#1 \\{x\\} \\$5 \\textasciitilde{} \\textasciicircum{} \\textbackslash{}input\\{secret\\}",
    );
  });

  it("drops characters pdfLaTeX can't typeset and reports them", () => {
    expect(unsupportedCharacters("Great team 🚀 — café")).toEqual(["🚀"]);
    expect(esc("Great 🚀")).toBe("Great ");
  });

  it("only links to web and mail addresses", () => {
    expect(safeUrl("github.com/ayesha")).toBe("https://github.com/ayesha");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("https://x.com/a b")).toBeNull();
    expect(safeUrl("https://site.com/100%#top")).toBe("https://site.com/100\\%\\#top");
  });

  it("makes a complete document with the ATS text mapping", () => {
    const tex = cvToLatex(sample());
    expect(tex).toContain("\\documentclass[10pt,a4paper]{article}");
    expect(tex).toContain("\\pdfgentounicode=1");
    expect(tex).toContain("\\cvsection{Experience}");
    expect(tex).toContain("Jan 2022 -- Present");
    expect(tex).toContain("\\href{mailto:ayesha@example.com}{ayesha@example.com}");
    expect(tex.trim().endsWith("\\end{document}")).toBe(true);
  });

  it("leaves out sections with nothing in them", () => {
    const cv = starterCv("A", "a@b.co");
    expect(cvToLatex(cv)).not.toContain("\\cvsection{Experience}");
  });

  it("puts no stand-in text in an empty CV", () => {
    const cv = starterCv();
    cv.sections.push({ id: "x", type: "custom", title: "", items: [{ id: "y", text: "Something" }] });
    const tex = cvToLatex(cv);
    expect(tex).not.toContain("Your Name");
    expect(tex).not.toContain("Untitled");
    expect(tex).toContain("Something");
  });
});

function withProject(tech: string): CvData {
  const cv = sample();
  cv.sections.push({
    id: "p",
    type: "projects",
    title: "Projects",
    items: [{ id: "p1", name: "Cricket Sansar", link: "https://cricketsansar.com", tech, bullets: [{ id: "pb1", text: "Live scores on web and mobile" }] }],
  });
  return cv;
}

describe("projects", () => {
  it("prints the name with its link, and what it was built with on the right", () => {
    const latex = cvToLatex(withProject("React, Node.js, Redis"));
    expect(latex).toContain("\\textbf{Cricket Sansar}\\enspace{\\small \\href{https://cricketsansar.com}{cricketsansar.com}}\\unskip");
    // Pushed right, or onto the next line when the row is full, never run into the link.
    expect(latex).toContain("\\hfil\\mbox{{\\small React, Node.js, Redis}}{\\parfillskip=0pt");
    expect(cvToLatex(withProject(""))).toContain("\\textbf{Cricket Sansar}\\enspace{\\small \\href{https://cricketsansar.com}{cricketsansar.com}}\\par");
  });

  it("counts what a project was built with when matching to a job", () => {
    expect(cvPlainText(withProject("Redis, Cloudflare R2"))).toContain("Redis, Cloudflare R2");
  });

  it("opens CVs saved before projects had a tech list", () => {
    const saved = JSON.parse(JSON.stringify(withProject("React"))) as { sections: { type: string; items?: Record<string, unknown>[] }[] };
    delete saved.sections.find((section) => section.type === "projects")!.items![0].tech;
    const project = cleanCvData(saved)!.sections.find((section) => section.type === "projects");
    expect(project?.type === "projects" && project.items[0]).toMatchObject({ name: "Cricket Sansar", tech: "" });
  });
});

describe("cleaning CV data", () => {
  it("accepts a valid CV and rejects junk", () => {
    expect(cleanCvData(sample())?.basics.name).toBe("Ayesha Khan");
    expect(cleanCvData({ hello: "world" })).toBeNull();
  });

  it("keeps one standard format: standard headings, each kind of section once", () => {
    const cv = sample();
    const skills = cv.sections.find((section) => section.type === "skills");
    if (skills?.type !== "skills") throw new Error("sample has skills");
    skills.title = "My Toolbox";
    cv.sections.push({ id: "s2", type: "skills", title: "More skills", groups: [{ id: "g9", label: "Tools", skills: "Docker" }] });
    cv.sections.push({ id: "c1", type: "custom", title: "Talks", items: [{ id: "t1", text: "JSConf" }] });
    cv.sections.push({ id: "c2", type: "custom", title: "Publications", items: [{ id: "p1", text: "A paper" }] });
    const clean = cleanCvData(cv)!;
    const kept = clean.sections.filter((section) => section.type === "skills");
    expect(kept).toHaveLength(1);
    expect(kept[0].title).toBe("Skills");
    expect(kept[0].type === "skills" && kept[0].groups.map((group) => group.id)).toContain("g9");
    expect(clean.sections.filter((section) => section.type === "custom").map((section) => section.title)).toEqual(["Talks", "Publications"]);
    expect(cvToLatex(clean)).toContain("\\cvsection{Skills}");
    expect(cvToLatex(clean)).not.toContain("My Toolbox");
  });
});

describe("suggestions", () => {
  it("flags missing essentials as fixes", () => {
    const titles = cvSuggestions(starterCv()).filter((s) => s.level === "fix").map((s) => s.title);
    expect(titles).toContain("Add your name");
    expect(titles).toContain("Add your email address");
    expect(titles).toContain("Add your work experience");
  });

  it("marks what's simply not filled in, so the editor can leave it unsaid", () => {
    const fixes = cvSuggestions(starterCv()).filter((s) => s.level === "fix");
    expect(fixes.length).toBeGreaterThan(0);
    expect(fixes.every((s) => s.missing)).toBe(true);
    const cv = sample();
    cv.basics.email = "not-an-email";
    expect(cvSuggestions(cv).some((s) => s.title === "Check your email address" && !s.missing)).toBe(true);
  });

  it("points at the exact bullet, and asks an \"Other\" section for a heading", () => {
    const cv = sample();
    const [experience] = cv.sections;
    if (experience.type === "experience") experience.items[0].bullets.push({ id: "weak", text: "Responsible for the design system and its docs" });
    cv.sections.push({ id: "other", type: "custom", title: " ", items: [{ id: "o1", text: "Speaker at JSConf" }] });
    const found = cvSuggestions(cv);
    expect(found.some((s) => s.target === "bullet:weak" && s.title === "Start with a strong verb")).toBe(true);
    expect(found.some((s) => s.target === "section:other" && s.title === "Give this section a heading")).toBe(true);
  });

  it("checks dates", () => {
    const cv = sample();
    const [experience] = cv.sections;
    if (experience.type === "experience") experience.items[0] = { ...experience.items[0], current: false, start: "Mar 2023", end: "Jan 2022" };
    expect(cvSuggestions(cv).some((s) => s.title === "The end date is before the start date")).toBe(true);
  });

  it("asks to shorten past two pages", () => {
    expect(cvSuggestions(sample(), { pages: 3 }).some((s) => s.target === "length")).toBe(true);
  });
});

describe("tailoring", () => {
  it("moves the most relevant bullets and skills up, without adding anything", () => {
    const main = sample();
    const { data, matched, gaps } = tailorCv(main, {
      title: "Senior Frontend Engineer",
      text: "You'll work with React, Next.js and TypeScript. Kubernetes and Terraform experience is a plus.",
    });
    const [experience] = data.sections;
    if (experience.type !== "experience") throw new Error("expected experience");
    expect(experience.items[0].bullets.map((b) => b.text)).toEqual([
      "Cut load time 38% by moving React rendering to the server with Next.js",
      "Built the GraphQL gateway in TypeScript serving 2M requests a day",
      "Wrote the onboarding docs for 30 new hires",
    ]);
    const skills = data.sections[2];
    if (skills.type !== "skills") throw new Error("expected skills");
    expect(skills.groups[0].skills.split(", ").slice(0, 2).sort()).toEqual(["React", "TypeScript"]);
    expect(matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(gaps).toEqual(expect.arrayContaining(["Kubernetes", "Terraform"]));
    // The main CV is untouched.
    const original = main.sections[0];
    if (original.type === "experience") expect(original.items[0].bullets[0].id).toBe("b1");
  });

  it("puts a project's tools in the posting's order, keeping bracketed lists whole", () => {
    expect(listItems("Shopify (Liquid, Apps), WordPress (themes, plugins), Redis")).toEqual(["Shopify (Liquid, Apps)", "WordPress (themes, plugins)", "Redis"]);
    const { data } = tailorCv(withProject("WordPress (themes, plugins), Redis, React"), { title: "Frontend Engineer", text: "We use React every day." });
    const projects = data.sections.find((section) => section.type === "projects");
    expect(projects?.type === "projects" && projects.items[0].tech).toBe("React, WordPress (themes, plugins), Redis");
  });

  it("ignores what the posting says about how the company hires", () => {
    const { gaps } = tailorCv(sample(), {
      title: "Frontend Engineer",
      text: "You'll build our web app in Vue. We are an Equal Employment Opportunity Employer. These AI tools assist our recruitment team; final hiring decisions are made by people.",
    });
    expect(gaps).toContain("Vue");
    expect(gaps).not.toContain("Recruitment");
  });
});

describe("bold", () => {
  it("toggles bold on a selection, keeping edge spaces outside", () => {
    const text = "Cut load time by 40% this year";
    const start = text.indexOf("by 40%") - 1;
    const end = start + " by 40% ".length;
    const [bold, from, to] = toggleBold(text, start, end);
    expect(bold).toBe("Cut load time **by 40%** this year");
    expect(bold.slice(from, to)).toBe("by 40%");
    const [plain] = toggleBold(bold, from, to);
    expect(plain).toBe(text);
    expect(toggleBold(bold, from - 2, to + 2)[0]).toBe(text);
  });

  it("prints bold in the PDF, and only bold", () => {
    const cv = sample();
    cv.basics.summary = "Engineer who **cut costs by 30%** & shipped _fast_";
    const [experience] = cv.sections;
    if (experience.type === "experience") experience.items[0].bullets = [{ id: "b", text: "**Led** a team of 4" }, { id: "c", text: "* Pasted bullet" }];
    const tex = cvToLatex(cv);
    expect(tex).toContain("Engineer who \\textbf{cut costs by 30\\%} \\& shipped \\_fast\\_");
    expect(tex).toContain("\\item \\textbf{Led} a team of 4");
    expect(tex).toContain("\\item Pasted bullet");
  });

  it("leaves bold markers out of the words used for checks and matching", () => {
    expect(plainText("Built **React** apps, ** not bold**")).toBe("Built React apps, ** not bold**");
    const cv = sample();
    const [experience] = cv.sections;
    if (experience.type === "experience") experience.items[0].bullets = [{ id: "w", text: "**Responsible for** the checkout flow and its tests" }];
    expect(cvSuggestions(cv).some((s) => s.target === "bullet:w" && s.title === "Start with a strong verb")).toBe(true);
  });
});
