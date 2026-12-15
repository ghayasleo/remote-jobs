import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CvLibrary } from "@/components/cv-maker/cv-library";
import { CV_MAKER_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "Your CVs" };

// A private list drawn in the browser: no need for Next to check it can be shown instantly.
export const instant = false;

/** Every CV the person has. Each one opens at /dashboard/cv/main or /dashboard/cv/<id>. */
export default function CvListPage() {
  // Development only for now (see lib/features.ts).
  if (!CV_MAKER_ENABLED) notFound();
  return <CvLibrary />;
}
