import { readKey } from "@/lib/ai/key-format";
import { creditsFor, freeTailoringFor } from "@/lib/ai/credits";
import { CREDITS_MODEL_LABEL } from "@/lib/ai/credits-model";
import { aiAccessFor, keyStatus, overHourlyLimit, recordUsage, removeKey, setKeyModel, storeKey } from "@/lib/ai/keys";
import { ProviderError, defaultModel, listModels, type ModelOption } from "@/lib/ai/providers";
import { vaultReady } from "@/lib/ai/vault";
import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { PAID_ONLY, hasPaidPlan } from "@/lib/plan";

// The signed-in person's AI key. Write-only: it can be added, replaced or
// removed, and its model changed, but no answer here ever includes the key;
// only which company it's for, the model and its last four characters.

const NO_STORE = { "cache-control": "private, no-store" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
const notFound = () => json({ error: "Not found" }, 404);

async function signedIn(request: Request, { write }: { write: boolean }) {
  if (!CV_MAKER_ENABLED) return { error: notFound() };
  if (write && !isSameOrigin(request)) return { error: json({ error: "Cross-site request" }, 403) };
  const user = await currentUser();
  if (!user) return { error: json({ error: "Not signed in" }, 401) };
  return { user };
}

/**
 * The key's status, whether one can be added, the plan's included tailored CVs
 * and, without a plan, the free one (each null when it doesn't apply or credits
 * are off); with ?models=1, also the models the key can
 * use (asked of the provider, with the key).
 */
export async function GET(request: Request) {
  const { user, error } = await signedIn(request, { write: false });
  if (error) return error;
  const [status, paid, included, freeOne] = await Promise.all([keyStatus(user.id), hasPaidPlan(user.id), creditsFor(user.id), freeTailoringFor(user.id)]);
  const credits = included && { ...included, modelLabel: CREDITS_MODEL_LABEL };
  const free = freeOne && { ...freeOne, modelLabel: CREDITS_MODEL_LABEL };
  const base = { key: status, ready: vaultReady(), paid, credits, free };
  if (!status || new URL(request.url).searchParams.get("models") !== "1") return json(base);
  const access = await aiAccessFor(user.id);
  if (!access) return json({ ...base, models: [] });
  try {
    return json({ ...base, models: await listModels(access.provider, access.key) });
  } catch (failure) {
    return json({ ...base, models: [], error: failure instanceof ProviderError ? failure.message : "Couldn't list the models." });
  }
}

/** Adds or replaces the key: { key, model? }. It's checked with its provider first, then sealed and stored. */
export async function POST(request: Request) {
  const { user, error } = await signedIn(request, { write: true });
  if (error) return error;
  if (!(await hasPaidPlan(user.id))) return json({ error: PAID_ONLY }, 402);
  if (!vaultReady()) return json({ error: "AI keys can't be saved on this server yet." }, 503);
  if (await overHourlyLimit(user.id, "key-check")) return json({ error: "Too many keys tried in the last hour. Try again later." }, 429);

  const body = (await request.json().catch(() => null)) as { key?: unknown; model?: unknown } | null;
  const read = readKey(typeof body?.key === "string" ? body.key : "");
  if (!read.ok) return json({ error: read.reason }, 400);

  let models: ModelOption[];
  try {
    models = await listModels(read.provider, read.key);
  } catch (failure) {
    await recordUsage(user.id, { kind: "key-check", provider: read.provider, ok: false });
    return json({ error: failure instanceof ProviderError ? failure.message : "Couldn't check that key just now." }, 400);
  }
  await recordUsage(user.id, { kind: "key-check", provider: read.provider, ok: true });
  const wanted = typeof body?.model === "string" ? body.model : "";
  const model = models.some((option) => option.id === wanted) ? wanted : defaultModel(read.provider, models);
  await storeKey(user.id, read.provider, read.key, model);
  return json({ key: await keyStatus(user.id), models });
}

/** Changes the model: { model }, one the key can use. */
export async function PATCH(request: Request) {
  const { user, error } = await signedIn(request, { write: true });
  if (error) return error;
  const body = (await request.json().catch(() => null)) as { model?: unknown } | null;
  const model = typeof body?.model === "string" ? body.model.slice(0, 200) : "";
  const access = await aiAccessFor(user.id);
  if (!access) return json({ error: "Add your AI key first." }, 404);
  try {
    const models = await listModels(access.provider, access.key);
    if (!models.some((option) => option.id === model)) return json({ error: "This key can't use that model." }, 400);
  } catch (failure) {
    return json({ error: failure instanceof ProviderError ? failure.message : "Couldn't check that model just now." }, 400);
  }
  await setKeyModel(user.id, model);
  return json({ key: await keyStatus(user.id) });
}

/** Removes the key for good. */
export async function DELETE(request: Request) {
  const { user, error } = await signedIn(request, { write: true });
  if (error) return error;
  await removeKey(user.id);
  return json({ key: null });
}
