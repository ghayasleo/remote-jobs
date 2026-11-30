import { describe, expect, it } from "vitest";
import { importCv, type ImportLine } from "@/lib/cv-maker/import";
import type { CvSection, LineSection } from "@/lib/cv-maker/model";

const lines = (text: string, sizes: Record<number, number> = {}): ImportLine[] =>
  text
    .trim()
    .split("\n")
    .map((line, index) => ({ text: line.trim(), size: sizes[index] ?? (Object.keys(sizes).length ? 10 : 0) }));

type Of<T> = T extends "experience" | "education" | "projects" | "skills" ? Extract<CvSection, { type: T }> : LineSection;
const section = <T extends CvSection["type"]>(sections: CvSection[], type: T) => sections.find((candidate) => candidate.type === type) as Of<T> | undefined;

describe("importing a CV", () => {
  it("reads a PDF made by the CV maker back into the same fields", () => {
    const pdf = lines(
      `Ayesha Khan
Senior Frontend Engineer
ayesha@example.com | +92 300 1234567 | Lahore, Pakistan | linkedin.com/in/ayesha
Summary
Frontend engineer with 7 years building React and Next.js apps for remote-first teams. Cut page load
times by 40% at Acme.
Remote Work
Time zone: UTC+5 (Pakistan)
Working hours: Overlap 4 hours with CET
Work authorization: Pakistani citizen; contractor via Deel
Experience
Senior Frontend Engineer\tMar 2022 – Present
Acme & Co.\tRemote
• Cut median page load from 3.1s to 1.8s by moving product pages to React Server Components and
streaming.
• Led a design system adopted by 12 squads.
Frontend Engineer\tJan 2019 – Feb 2022
Globex Labs\tBerlin, Germany (remote)
• Built a TypeScript dashboard handling 50k+ daily users
Skills
Languages: TypeScript, JavaScript, SQL
Tools: Git, Docker
Education
BSc Computer Science\t2014 – 2018
University of Engineering & Technology\tLahore
Languages
• English (fluent)
• Urdu (native)`,
      { 0: 18 },
    );
    const { data, found } = importCv(pdf);
    expect(data.basics).toMatchObject({ name: "Ayesha Khan", headline: "Senior Frontend Engineer", email: "ayesha@example.com", phone: "+92 300 1234567", location: "Lahore, Pakistan" });
    expect(data.basics.links.map((link) => link.url)).toEqual(["linkedin.com/in/ayesha"]);
    expect(data.basics.summary).toBe("Frontend engineer with 7 years building React and Next.js apps for remote-first teams. Cut page load times by 40% at Acme.");
    expect(data.remote).toMatchObject({ timezone: "UTC+5 (Pakistan)", hours: "Overlap 4 hours with CET", authorization: "Pakistani citizen; contractor via Deel" });

    const experience = section(data.sections, "experience")!;
    expect(experience.items).toHaveLength(2);
    expect(experience.items[0]).toMatchObject({ role: "Senior Frontend Engineer", organisation: "Acme & Co.", location: "Remote", start: "Mar 2022", end: "", current: true });
    expect(experience.items[0].bullets.map((bullet) => bullet.text)).toEqual([
      "Cut median page load from 3.1s to 1.8s by moving product pages to React Server Components and streaming.",
      "Led a design system adopted by 12 squads.",
    ]);
    expect(experience.items[1]).toMatchObject({ role: "Frontend Engineer", organisation: "Globex Labs", location: "Berlin, Germany (remote)", start: "Jan 2019", end: "Feb 2022" });

    expect(section(data.sections, "skills")!.groups.map(({ label, skills }) => [label, skills])).toEqual([
      ["Languages", "TypeScript, JavaScript, SQL"],
      ["Tools", "Git, Docker"],
    ]);
    expect(section(data.sections, "education")!.items[0]).toMatchObject({ degree: "BSc Computer Science", organisation: "University of Engineering & Technology", location: "Lahore", start: "2014", end: "2018" });
    expect(section(data.sections, "languages")!.items.map((item) => item.text)).toEqual(["English (fluent)", "Urdu (native)"]);
    expect(found).toEqual(["2 roles", "5 skills", "1 education entry", "2 languages"]);
  });

  it("reads a Word CV with other layouts", () => {
    const docx = lines(`RESUME
Bilal Ahmed
Backend Developer
Karachi, Pakistan • bilal.ahmed@mail.com • (021) 3456-7890 • github.com/bilal
Experienced backend developer who builds reliable APIs and data pipelines for fintech products.
WORK EXPERIENCE
Payments Co — Backend Developer
June 2021 - Present
• Built the settlement service in Go, processing 2M transactions a day
• Cut API latency by 35%
Software Engineer at StartUp Ltd
2019 - 2021
• Wrote the first version of the billing system
EDUCATION
Bachelor of Science in Software Engineering
NED University, Karachi
2019
TECHNICAL SKILLS
• Go, Python, PostgreSQL
• Kafka
Languages
English, Urdu, Sindhi
Publications
• A paper on payment retries, 2022`);
    const { data } = importCv(docx);
    expect(data.basics.name).toBe("Bilal Ahmed");
    expect(data.basics.headline).toBe("Backend Developer");
    expect(data.basics.email).toBe("bilal.ahmed@mail.com");
    expect(data.basics.phone).toBe("(021) 3456-7890");
    expect(data.basics.location).toBe("Karachi, Pakistan");
    expect(data.basics.links.map((link) => link.url)).toEqual(["github.com/bilal"]);
    expect(data.basics.summary).toBe("Experienced backend developer who builds reliable APIs and data pipelines for fintech products.");

    const experience = section(data.sections, "experience")!;
    expect(experience.items.map(({ role, organisation, start, end, current }) => ({ role, organisation, start, end, current }))).toEqual([
      { role: "Backend Developer", organisation: "Payments Co", start: "June 2021", end: "", current: true },
      { role: "Software Engineer", organisation: "StartUp Ltd", start: "2019", end: "2021", current: false },
    ]);
    expect(experience.items[0].bullets).toHaveLength(2);
    const education = section(data.sections, "education")!.items[0];
    expect(education).toMatchObject({ degree: "Bachelor of Science in Software Engineering", end: "2019" });
    expect(education).toMatchObject({ organisation: "NED University", location: "Karachi" });
    expect(section(data.sections, "skills")!.groups[0].skills).toBe("Go, Python, PostgreSQL, Kafka");
    expect(section(data.sections, "languages")!.items.map((item) => item.text)).toEqual(["English", "Urdu", "Sindhi"]);
    const own = data.sections.find((candidate) => candidate.type === "custom");
    expect(own?.title).toBe("Publications");
  });

  it("splits projects without dates by their heading rows, with what each was built with", () => {
    const { data, found } = importCv(
      lines(`Projects
Cricket Sansar: Live Scores Platform cricketsansar.com\tReact, React Native, Node.js, Redis, R2
◦ Live cricket scores on web, Android and iOS (built for 366 Technologies): Sportmonks Cricket API, WhatsApp
Cloud API OTP login, Twilio SMS, Facebook conversion tracking, Cloudflare R2 media; self-hosted on Coolify
with PostgreSQL.
Starr Luxury Cars: Car Rental Platform starrluxurycars.com\tWordPress, WooCommerce, PHP, Cloudflare
◦ Rebuilt location-based pricing with a cookie-driven URL architecture so each city shows correct rates; fixed
a regional pricing bug affecting live checkout.
◦ Diagnosed a caching conflict that passed every synthetic speed test while slowing down every real visitor;
resolved it and restored full-page cache hit rates.
VPNGuider: VPN Reviews and Guides vpnguider.com
◦ VPN reviews site and app, rebuilt after a WP File Manager exploit.
Tech stack: WordPress, React, Express`),
    );
    const projects = section(data.sections, "projects")!;
    expect(projects.items.map(({ name, link, tech }) => ({ name, link, tech }))).toEqual([
      { name: "Cricket Sansar: Live Scores Platform", link: "cricketsansar.com", tech: "React, React Native, Node.js, Redis, R2" },
      { name: "Starr Luxury Cars: Car Rental Platform", link: "starrluxurycars.com", tech: "WordPress, WooCommerce, PHP, Cloudflare" },
      { name: "VPNGuider: VPN Reviews and Guides", link: "vpnguider.com", tech: "WordPress, React, Express" },
    ]);
    expect(projects.items.map((item) => item.bullets.length)).toEqual([1, 2, 1]);
    expect(projects.items[0].bullets[0].text).toMatch(/^Live cricket scores .* with PostgreSQL\.$/);
    expect(found).toContain("3 projects");
  });

  it("finds nothing it can't see, and never invents details", () => {
    const { data, found } = importCv(lines("Just some words without any structure at all"));
    expect(data.basics.email).toBe("");
    expect(data.sections).toEqual([]);
    expect(found).toEqual([]);
  });
});
