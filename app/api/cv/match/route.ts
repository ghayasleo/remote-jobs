import { currentUser } from "@/lib/auth/session";
import { aiStatusFor } from "@/lib/ai/credits";
import { matchForJob } from "@/lib/cv-maker/store";
import { CV_MAKER_ENABLED } from "@/lib/features";

const NO_STORE = { "cache-control": "private, no-store" };

/**
 * How the signed-in person's main CV lines up with one job: ?job=company/id.
 * 402 without the paid plan, 409 before there's a main CV.
 */
export async function GET(request: Request) {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const jobKey = (new URL(request.url).searchParams.get("job") ?? "").slice(0, 400);
  const result = await matchForJob(user.id, jobKey);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  const { title, companyName, domain, found, missing, missingMore, notes, requirements, tailoredId } = result;
  // What would tailor it (the person's key, or the plan's included CVs), so the popup can say so or offer a way forward.
  const ai = await aiStatusFor(user.id);
  return Response.json({ title, companyName, domain, found, missing, missingMore, notes, requirements, tailoredId, ai }, { headers: NO_STORE });
}
