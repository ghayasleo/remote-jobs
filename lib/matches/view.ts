import type { FitNote } from "@/lib/cv/fit";
import type { EligibilityAnswer } from "@/lib/eligibility";

// What the Matches tab and its API share. No server code here.

export const MATCH_FREQUENCIES = ["off", "daily", "hourly"] as const;
export type MatchFrequency = (typeof MATCH_FREQUENCIES)[number];

export const MATCH_FREQUENCY_LABELS: Record<MatchFrequency, string> = {
  off: "Off",
  daily: "Once a day",
  hourly: "Within the hour",
};

export type MatchSettings = { frequency: MatchFrequency; closed: boolean };

/** One matching role as the Matches tab shows it. */
export type MatchView = {
  key: string;
  href: string;
  title: string;
  companyName: string;
  domain: string | null;
  location: string;
  postedAt: string | null;
  /** Posted in the last day. */
  isNew: boolean;
  /** Why it's a match: the skills the CV shows. */
  skills: string;
  /** Whether the person can apply from where their CV says they live. */
  where: { answer: EligibilityAnswer; text: string } | null;
  years: FitNote | null;
};
