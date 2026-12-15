import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatchesView } from "@/components/matches/matches-view";
import { CV_MAKER_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "Matches" };

// A private list drawn in the browser: no need for Next to check it can be shown instantly.
export const instant = false;

/** Open jobs that fit the person's main CV, and their notifications. Like the CV tools, development only for now. */
export default function MatchesPage() {
  if (!CV_MAKER_ENABLED) notFound();
  return <MatchesView />;
}
