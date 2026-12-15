import "server-only";

import { db } from "@/lib/db";
import { PROVIDERS, isProvider, keyHint, modelLabel, type Provider } from "./key-format";
import { needsResealing, seal, unseal, type Sealed } from "./vault";

// A person's stored API key and how much the AI tools have been used. The key
// goes in sealed and only ever comes out inside the request that uses it
// (aiAccessFor); nothing here returns it to a browser.

type KeyRow = {
  provider: string;
  model: string;
  ciphertext: string;
  iv: string;
  tag: string;
  key_version: string;
  hint: string;
  created_at: Date | string;
  last_used_at: Date | string | null;
};

export type KeyStatus = {
  provider: Provider;
  providerLabel: string;
  model: string;
  modelLabel: string;
  hint: string;
  addedAt: string;
  lastUsedAt: string | null;
  /** Tailored CVs made with it this calendar month. */
  runsThisMonth: number;
};

const sealedOf = (row: KeyRow): Sealed => ({ ciphertext: row.ciphertext, iv: row.iv, tag: row.tag, version: row.key_version });
const iso = (value: Date | string) => new Date(value).toISOString();

export async function keyStatus(userId: string): Promise<KeyStatus | null> {
  const [row] = (await db()`select provider, model, hint, created_at, last_used_at from ai_keys where user_id = ${userId}`) as KeyRow[];
  if (!row || !isProvider(row.provider)) return null;
  const [{ runs }] = (await db()`
    select count(*)::int as runs from ai_usage
    where user_id = ${userId} and kind = 'tailor' and ok and created_at >= date_trunc('month', now())`) as { runs: number }[];
  return {
    provider: row.provider,
    providerLabel: PROVIDERS[row.provider].label,
    model: row.model,
    modelLabel: modelLabel(row.model),
    hint: row.hint,
    addedAt: iso(row.created_at),
    lastUsedAt: row.last_used_at ? iso(row.last_used_at) : null,
    runsThisMonth: runs,
  };
}

export async function storeKey(userId: string, provider: Provider, key: string, model: string) {
  const sealed = seal(key, { userId, provider });
  await db()`
    insert into ai_keys (user_id, provider, model, ciphertext, iv, tag, key_version, hint)
    values (${userId}, ${provider}, ${model}, ${sealed.ciphertext}, ${sealed.iv}, ${sealed.tag}, ${sealed.version}, ${keyHint(key)})
    on conflict (user_id) do update set
      provider = excluded.provider, model = excluded.model, ciphertext = excluded.ciphertext, iv = excluded.iv,
      tag = excluded.tag, key_version = excluded.key_version, hint = excluded.hint,
      created_at = now(), updated_at = now(), last_used_at = null`;
}

export async function setKeyModel(userId: string, model: string) {
  await db()`update ai_keys set model = ${model}, updated_at = now() where user_id = ${userId}`;
}

export async function removeKey(userId: string): Promise<boolean> {
  const rows = await db()`delete from ai_keys where user_id = ${userId} returning user_id`;
  return rows.length > 0;
}

/** What one AI request runs on: the person's own key, or the site's key for the plan's included CVs (lib/ai/credits.ts). */
export type AiAccess = { source: "own-key" | "credits" | "free"; provider: Provider; model: string; key: string };

/**
 * The person's own key, when they've added one (otherwise tailoring can run on
 * the plan's included CVs: lib/ai/credits.ts). The key is decrypted here, for the one
 * request that uses it, and sealed again if the server's secret has changed.
 */
export async function aiAccessFor(userId: string): Promise<AiAccess | null> {
  const [row] = (await db()`select provider, model, ciphertext, iv, tag, key_version, hint, created_at, last_used_at from ai_keys where user_id = ${userId}`) as KeyRow[];
  if (!row || !isProvider(row.provider)) return null;
  const owner = { userId, provider: row.provider };
  let key: string;
  try {
    key = unseal(sealedOf(row), owner);
  } catch {
    // Sealed with a secret that's gone, or changed: unusable, so it's as if there were no key.
    return null;
  }
  if (needsResealing(sealedOf(row))) {
    const again = seal(key, owner);
    await db()`update ai_keys set ciphertext = ${again.ciphertext}, iv = ${again.iv}, tag = ${again.tag}, key_version = ${again.version} where user_id = ${userId}`;
  }
  await db()`update ai_keys set last_used_at = now() where user_id = ${userId}`;
  return { source: "own-key", provider: row.provider, model: row.model, key };
}

export type UsageKind = "key-check" | "tailor";

// How many of each per hour: enough for real use, too few to run up a bill or test stolen keys in bulk.
const PER_HOUR: Record<UsageKind, number> = { "key-check": 10, tailor: 20 };

export async function overHourlyLimit(userId: string, kind: UsageKind): Promise<boolean> {
  const [{ count }] = (await db()`
    select count(*)::int as count from ai_usage
    where user_id = ${userId} and kind = ${kind} and created_at > now() - interval '1 hour'`) as { count: number }[];
  return count >= PER_HOUR[kind];
}

export async function recordUsage(
  userId: string,
  usage: {
    kind: UsageKind;
    source?: AiAccess["source"];
    provider?: Provider;
    model?: string;
    inputTokens?: number;
    outputTokens?: number;
    ok: boolean;
  },
) {
  await db()`
    insert into ai_usage (user_id, kind, source, provider, model, input_tokens, output_tokens, ok)
    values (${userId}, ${usage.kind}, ${usage.source ?? "own-key"}, ${usage.provider ?? null}, ${usage.model ?? null}, ${usage.inputTokens ?? null}, ${usage.outputTokens ?? null}, ${usage.ok})`;
}
