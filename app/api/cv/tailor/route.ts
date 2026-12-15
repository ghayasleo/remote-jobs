import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { tailorForJob } from "@/lib/cv-maker/store";
import { CV_MAKER_ENABLED } from "@/lib/features";

const NO_STORE = { "cache-control": "private, no-store" };

// The model can take a minute or two to think a rewrite through.
export const maxDuration = 300;

/**
 * Makes (or finds) the CV tailored to one job: { jobKey: "company/id" }, with
 * again: true to make it afresh from the main CV. Runs on the free tailored CV,
 * the plan's included ones or the person's own key (lib/ai/credits.ts): 428 when
 * none can be used, 402 without a plan when there's no free tailoring at all.
 */
export async function POST(request: Request) {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { jobKey?: unknown; again?: unknown } | null;
  const jobKey = typeof body?.jobKey === "string" ? body.jobKey.slice(0, 400) : "";
  const result = await tailorForJob(user.id, jobKey, { again: body?.again === true });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return Response.json({ id: result.record.id, created: result.created, matched: result.matched, gaps: result.record.gaps }, { headers: NO_STORE });
}
