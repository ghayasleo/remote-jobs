import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqSection } from "@/components/faq-section";
import { PayHistogram } from "@/components/salaries/pay-histogram";
import { PaySlips } from "@/components/salaries/pay-slips";
import { SalaryList } from "@/components/salaries/salary-list";
import { surface } from "@/components/ui/surface";
import { getSalaryData } from "@/lib/data/salaries";
import { formatDate } from "@/lib/format";
import { DEFAULT_JOB_PARAMS, JOB_CATEGORIES, JOB_CATEGORY_KEYS, serializeJobParams, type JobCategory } from "@/lib/jobs";
import { MIN_SALARY_ROLES, byPay, salaryCategories, salaryFaqs, salaryHistogram, salaryPath, salaryStats, usd } from "@/lib/salaries";
import { cn } from "@/lib/utils";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/site";

const SHOWN = 50;
/** The best-paid few as cards; the rest of the first 50 as a list. */
const CARDS = 8;
const isCategory = (value: string): value is JobCategory => (JOB_CATEGORY_KEYS as string[]).includes(value);

async function categoryData(slug: string) {
  if (!isCategory(slug)) return null;
  const data = await getSalaryData();
  const roles = data.roles.filter((role) => role.category === slug).sort(byPay);
  if (roles.length < MIN_SALARY_ROLES) return null;
  return { category: slug, label: JOB_CATEGORIES[slug], roles, all: data.roles, updatedAt: data.updatedAt };
}

export async function generateStaticParams() {
  const { roles } = await getSalaryData();
  const categories = salaryCategories(roles).map(({ key }) => ({ category: key }));
  // Cache Components needs at least one; without data it renders "not found".
  return categories.length > 0 ? categories : [{ category: "engineering" }];
}

export async function generateMetadata({ params }: PageProps<"/salaries/[category]">): Promise<Metadata> {
  const data = await categoryData((await params).category);
  if (!data) return { title: "Not found", robots: { index: false } };
  const stats = salaryStats(data.roles);
  const title = `Remote ${data.label.toLowerCase()} salaries: ${usd(stats.medianMin)}–${usd(stats.medianMax)} median range`;
  const description = `What ${stats.count} remote ${data.label.toLowerCase()} job postings with a US-dollar range pay right now, and the highest-paying ones. Updated hourly.`;
  const url = salaryPath(data.category);
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, title, description, url, images: [DEFAULT_OG_IMAGE] } };
}

export default async function CategorySalariesPage({ params }: PageProps<"/salaries/[category]">) {
  const data = await categoryData((await params).category);
  if (!data) notFound();
  const { roles, all, label, category, updatedAt } = data;
  const stats = salaryStats(roles);
  const asOf = formatDate(updatedAt);
  const faqs = salaryFaqs({ label, stats, top: roles, asOf });
  const others = salaryCategories(all).filter((other) => other.key !== category);
  const jobsHref = `/jobs${serializeJobParams({ ...DEFAULT_JOB_PARAMS, category: [category], pay: true })}`;

  return (
    <div className="mx-auto max-w-4xl pb-12">
      <nav aria-label="Breadcrumb" className="px-4 pt-4 sm:px-6">
        <Link href="/salaries" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
          All remote salaries
        </Link>
      </nav>
      <header className="px-4 pt-3 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Remote {label.toLowerCase()} salaries</h1>
        <p className="mt-2 max-w-[40rem] leading-relaxed text-foreground/85">{faqs[0].answer}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          As of <time dateTime={updatedAt}>{asOf}</time>; open roles refresh every hour.
        </p>
      </header>

      <section aria-labelledby="spread" className={cn(surface, "mx-4 mt-6 p-5 sm:mx-6 sm:p-7")}>
        <h2 id="spread" className="text-3xl leading-tight font-extrabold tracking-[-0.03em] text-balance sm:text-4xl">
          The middle half pay <span className="tabular-nums">{usd(stats.p25)}–{usd(stats.p75)}</span>
        </h2>
        <p className="mt-2 text-muted-foreground">
          {stats.count} remote {label.toLowerCase()} roles with a yearly US-dollar range, by the middle of their range. The median is {usd(stats.medianMid)}.
        </p>
        <div className="mt-8">
          <PayHistogram
            buckets={salaryHistogram(roles)}
            p25={stats.p25}
            p75={stats.p75}
            median={stats.medianMid}
            caption={`Remote ${label.toLowerCase()} postings by the midpoint of their yearly range`}
          />
        </div>
      </section>

      <section aria-labelledby="roles" className="mt-14">
        <h2 id="roles" className="px-4 pb-4 text-xl font-bold tracking-tight sm:px-6">
          Best-paid first
        </h2>
        <div className="px-4 sm:px-6">
          <PaySlips roles={roles.slice(0, CARDS)} />
        </div>
        {roles.length > CARDS && (
          <div className="mt-4">
            <SalaryList roles={roles.slice(CARDS, SHOWN)} />
          </div>
        )}
        <p className="px-4 pt-4 sm:px-6">
          <Link href={jobsHref} className="font-medium text-primary underline underline-offset-4">
            See every {label.toLowerCase()} role that shows pay
          </Link>
        </p>
      </section>

      <div className="mt-14 max-w-3xl space-y-8 px-4 sm:px-6">
        <FaqSection faqs={faqs} />
        {others.length > 0 && (
          <section aria-labelledby="other-kinds">
            <h2 id="other-kinds" className="text-base font-bold tracking-tight">
              Other kinds of work
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((other) => (
                <li key={other.key}>
                  <Link
                    href={salaryPath(other.key)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    {other.label}
                    <span className="text-muted-foreground tabular-nums">{usd(other.medianMid)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
