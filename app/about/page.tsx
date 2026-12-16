import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRightIcon, PlugIcon } from "lucide-react";
import { CookieChoicesButton } from "@/components/analytics/cookie-choices-button";
import { BrandMark } from "@/components/brand/logo";
import { CopyAddressButton, CopyFeedButton } from "@/components/copy-feed-button";
import { InstallApp } from "@/components/install-app";
import { Button } from "@/components/ui/button";
import { UPSTREAM_REPO_URL } from "@/lib/data/companies";
import { getExploreData } from "@/lib/data/explore-data";
import { BOARD_COUNT } from "@/lib/data/job-boards";
import { providerNames } from "@/lib/data/job-boards/providers";
import { ANALYTICS_ENABLED } from "@/lib/google-tags";
import { MAKER, makerJsonLd } from "@/lib/maker";
import photo from "@/public/images/ghayas-ud-din.webp";
import { BLUESKY_URL, REPOSITORY_URL, absoluteUrl, jsonLd } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description:
    "Where Remote Jobs gets its data, how live roles work, how to add a company, and who built it: Ghayas Ud Din, a senior software engineer.",
  alternates: { canonical: "/about" },
};

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t pt-6">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="mt-2 max-w-[36rem] space-y-3 leading-relaxed text-foreground/90">{children}</div>
    </section>
  );
}

export default async function AboutPage() {
  const { companies, hiring } = await getExploreData();
  const hiringNow = Object.keys(hiring).length;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-12 sm:px-6">
      <BrandMark className="size-14" />
      <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">About Remote Jobs</h1>
      <p className="mt-3 max-w-[34rem] text-lg leading-relaxed text-foreground/90">
        Remote Jobs helps you find tech companies that hire remotely: where they hire, what they build with, and who’s
        hiring right now. No sign-up, no ads, no noise.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild className="h-11 rounded-full px-5">
          <Link href="/companies?hiring=true">See who’s hiring</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-5">
          <Link href="/companies">Explore all {companies.length}</Link>
        </Button>
        <Button asChild variant="ghost" className="h-11 rounded-full px-5">
          <Link href="/remote">Browse by stack and region</Link>
        </Button>
      </div>

      <div className="mt-10 space-y-8">
        <Section title="Where the data comes from">
          <p>
            Company profiles come from <External href={UPSTREAM_REPO_URL}>remoteintech/remote-jobs</External>, a
            community-maintained list of remote-friendly tech companies. We pick up changes every day. Companies that
            aren&apos;t on the list yet are added once we find their own job board with remote roles open, from Hacker
            News &ldquo;Who is hiring&rdquo; posts and the company names on other job sites (never their jobs). Their
            profiles say less: a name, a website and a line from their own site. {companies.length} companies in all.
          </p>
          <p>
            Open roles come straight from the job boards companies use ({providerNames()}) and refresh every hour. A
            role posted more than once, or once per country, shows once. We only connect a board to a company when it’s linked from the
            company’s own careers pages or posts, or the board carries the company’s exact name, or, for boards that carry no name, its
            address is the company’s name and its postings name the company, so roles are never guessed.
            Right now that covers {BOARD_COUNT} companies, {hiringNow} of them hiring.
          </p>
          <p>
            Logos come from Google’s favicon service, fetched by our server, so your browser never talks to Google.
          </p>
        </Section>

        <Section title="Add or fix a company">
          <p>
            The list lives on GitHub and anyone can improve it. If a company is missing or a profile is out of date,{" "}
            <External href={`${UPSTREAM_REPO_URL}/blob/main/CONTRIBUTING.md`}>add or edit it there</External>, and it
            shows up here within a day of being merged. No GitHub account?{" "}
            <Link href="/suggest" className="font-medium text-primary underline underline-offset-4">
              Suggest a company here
            </Link>{" "}
            instead.
          </p>
        </Section>

        <Section title="The numbers">
          <p>
            <Link href="/insights" className="font-medium text-primary underline underline-offset-4">
              State of remote hiring
            </Link>{" "}
            shows who’s hiring the most, what kind of work is remote, where companies hire and how many listings show pay,
            updated every hour.
          </p>
        </Section>

        <Section title="Follow new roles">
          <p>
            <Link href="/new" className="font-medium text-primary underline underline-offset-4">New this week</Link> lists
            the freshest remote roles. To follow them in a feed reader such as Feedly or Inoreader, copy a feed address
            and paste it into your reader.
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyFeedButton path="/feeds/jobs.xml">New roles feed</CopyFeedButton>
            <CopyFeedButton path="/feeds/companies.xml">New companies feed</CopyFeedButton>
          </div>
        </Section>

        <Section id="mcp" title="Use it from an AI assistant">
          <p>
            Remote Jobs has an MCP server, so AI assistants such as Claude, ChatGPT, Cursor and VS Code can search these
            companies and remote roles for you, with links back to their pages here. It’s free and needs no account or
            key. The address is{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm break-all">{absoluteUrl("/mcp")}</code>, and{" "}
            <Link href="/ai" className="font-medium text-primary underline underline-offset-4">
              this page
            </Link>{" "}
            shows how to add it to each one.
          </p>
          <CopyAddressButton
            path="/mcp"
            icon={<PlugIcon aria-hidden />}
            what="MCP address"
            hint="Paste it into your AI assistant as a custom connector or remote MCP server."
          >
            Copy MCP address
          </CopyAddressButton>
        </Section>

        <Section title="Use it like an app">
          <InstallApp />
        </Section>

        <Section title="Your privacy">
          <p>
            Browsing needs no account, and there are no ads.
            {ANALYTICS_ENABLED && (
              <>
                {" "}
                We count visits with Google Analytics and see how pages are used with Microsoft Clarity. In Europe they
                only set cookies once you allow them, and anyone can change their answer under{" "}
                <CookieChoicesButton className="font-medium text-primary underline underline-offset-4">
                  cookie choices
                </CookieChoicesButton>
                .
              </>
            )}
          </p>
        </Section>

        <section aria-labelledby="maker" className="rounded-2xl border p-5 sm:p-6">
          <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(makerJsonLd)} />
          <h2 id="maker" className="text-lg font-bold tracking-tight">
            Who’s behind it
          </h2>
          <div className="mt-4 flex items-center gap-4">
            <Image
              src={photo}
              alt={MAKER.name}
              placeholder="blur"
              // Already resized to 480px and 14 KB, so it's served as is.
              unoptimized
              className="size-20 shrink-0 rounded-full object-cover ring-1 ring-foreground/10 sm:size-24"
            />
            <div>
              <p className="font-semibold">{MAKER.name}</p>
              <p className="text-sm">{MAKER.jobTitle}</p>
            </div>
          </div>
          <div className="mt-4 max-w-[36rem] space-y-3 leading-relaxed text-foreground/90">
            <p>
              Hi, I’m Ghayas. For the past seven years I’ve been building web and mobile products, from online stores to
              SaaS apps and the systems that connect them, mostly with React, Next.js, Node and React Native.
            </p>
            <p>
              Remote Jobs began as a way to make the community-run remoteintech list easier to browse, and grew to show
              which of those companies are hiring right now.
            </p>
          </div>
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <External href={MAKER.work}>See my work</External>
            <External href={MAKER.github}>GitHub</External>
            <External href={MAKER.linkedin}>LinkedIn</External>
          </p>
        </section>

        <Section title="Credits">
          <p>
            Thanks to everyone who contributes to <External href="https://github.com/remoteintech">remoteintech</External>
            : the company profiles here are their work. They come from{" "}
            <External href={UPSTREAM_REPO_URL}>remoteintech/remote-jobs</External> and are used under its{" "}
            <External href={`${UPSTREAM_REPO_URL}/blob/main/LICENSE`}>ISC license</External>.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Source code on GitHub <ArrowUpRightIcon className="size-4" aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={BLUESKY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Follow on Bluesky <ArrowUpRightIcon className="size-4" aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </Section>
      </div>
    </div>
  );
}
