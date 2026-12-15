import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiSettings } from "@/components/cv-maker/ai-settings";
import { CV_MAKER_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "AI tailoring" };

// A private settings page drawn in the browser: no need for Next to check it can be shown instantly.
export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Which AI provider, key and model tailor the person's CVs. ?next= is the job to go back to once it's on. */
export default function AiTailoringPage({ searchParams }: { searchParams: SearchParams }) {
  // Development only for now (see lib/features.ts).
  if (!CV_MAKER_ENABLED) notFound();
  return (
    <Suspense fallback={<div className="h-96" aria-busy="true" />}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: SearchParams }) {
  const next = (await searchParams).next;
  return <AiSettings next={typeof next === "string" && next.startsWith("/jobs/") ? next : null} />;
}
