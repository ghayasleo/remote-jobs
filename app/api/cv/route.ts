import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { cleanCvData } from "@/lib/cv-maker/model";
import { keyStatus } from "@/lib/ai/keys";
import { deleteAllCvs, listCvs, saveMainCv, withJobs } from "@/lib/cv-maker/store";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { PAID_ONLY, hasPaidPlan } from "@/lib/plan";

const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

/**
 * The signed-in person's main CV and their tailored ones (each with its job),
 * whether they can change them (the paid plan), and which AI tailors them.
 */
export async function GET() {
  if (!CV_MAKER_ENABLED) return notFound();
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const [cvs, paid, key] = await Promise.all([listCvs(user.id), hasPaidPlan(user.id), keyStatus(user.id)]);
  const ai = key ? { providerLabel: key.providerLabel, modelLabel: key.modelLabel } : null;
  return Response.json({ main: cvs.main, tailored: await withJobs(cvs.tailored), paid, ai }, { headers: NO_STORE });
}

/** Deletes every CV the person has. Open without the paid plan: people can always remove what's theirs. */
export async function DELETE(request: Request) {
  if (!CV_MAKER_ENABLED) return notFound();
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  return Response.json({ deleted: await deleteAllCvs(user.id) }, { headers: NO_STORE });
}

/** Saves the main CV. Paid plan only (402). */
export async function PUT(request: Request) {
  if (!CV_MAKER_ENABLED) return notFound();
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { data?: unknown } | null;
  const data = cleanCvData(body?.data);
  if (!data) return Response.json({ error: "That isn't a CV the maker can read." }, { status: 400 });
  if (!(await hasPaidPlan(user.id))) return Response.json({ error: PAID_ONLY }, { status: 402, headers: NO_STORE });
  return Response.json(await saveMainCv(user.id, data), { headers: NO_STORE });
}
