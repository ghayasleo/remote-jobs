"use client";

import { toast } from "sonner";

export type TailorOutcome = "done" | "needs-key" | "failed";

/**
 * Makes (or opens) the CV tailored to a job and goes to it, or tells the
 * person why it couldn't (with a way forward). `again` makes it afresh from
 * the main CV, replacing the copy there is. "needs-key": there's nothing to
 * tailor with (no key of their own, and no included CVs left); the toast says
 * why and leads to the AI tailoring page.
 */
export async function tailorCvFor(jobKey: string, go: (href: string) => void, { again = false } = {}): Promise<TailorOutcome> {
  const response = await fetch("/api/cv/tailor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobKey, again }),
  }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as { id?: string; error?: string } | null;
  if (response?.ok && body?.id) {
    go(`/dashboard/cv/${body.id}`);
    return "done";
  }
  if (response?.status === 428) {
    toast(body?.error ?? "Add your AI key to tailor CVs.", { action: { label: "AI tailoring", onClick: () => go("/dashboard/cv/ai") } });
    return "needs-key";
  }
  if (response?.status === 409) {
    toast("Make your main CV first", {
      description: "Tailored CVs start from it.",
      action: { label: "Create your CV", onClick: () => go("/dashboard/cv/main") },
    });
    return "failed";
  }
  toast.error(body?.error ?? "Couldn't tailor your CV just now. Please try again.");
  return "failed";
}
