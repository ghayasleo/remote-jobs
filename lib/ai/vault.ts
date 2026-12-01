import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// The API keys people bring for the AI tools, encrypted before they reach the
// database: AES-256-GCM, a fresh 96-bit IV for every key, and its auth tag, so
// a changed byte fails to decrypt instead of giving back garbage.
//
// The secret is AI_KEYS_SECRET (32 random bytes, base64) in the server's
// environment: never in the database or the code, and different in
// development and production. A copy of the database alone holds no usable
// key. Each key is also bound to its owner and provider (authenticated data
// that isn't stored with it): copied onto another account's row, it won't
// decrypt. To rotate, move the old secret to AI_KEYS_SECRET_OLD and set a new
// one; keys are sealed again with the new one the next time they're used.

export type Sealed = { ciphertext: string; iv: string; tag: string; version: string };
export type Owner = { userId: string; provider: string };

type Secret = { key: Buffer; version: string };

function readSecret(name: "AI_KEYS_SECRET" | "AI_KEYS_SECRET_OLD"): Secret | null {
  const value = process.env[name];
  if (!value) return null;
  const key = Buffer.from(value, "base64");
  // The message names the variable, never its value.
  if (key.length !== 32) throw new Error(`${name} must be 32 random bytes in base64 (openssl rand -base64 32)`);
  return { key, version: createHash("sha256").update(key).digest("hex").slice(0, 12) };
}

/** Whether keys can be stored here at all: without the secret, the server refuses rather than storing them weakly. */
export function vaultReady(): boolean {
  try {
    return readSecret("AI_KEYS_SECRET") !== null;
  } catch {
    return false;
  }
}

const context = ({ userId, provider }: Owner) => Buffer.from(`ai-key:v1:${userId}:${provider}`, "utf8");

export function seal(plain: string, owner: Owner): Sealed {
  const secret = readSecret("AI_KEYS_SECRET");
  if (!secret) throw new Error("AI_KEYS_SECRET is not set");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret.key, iv);
  cipher.setAAD(context(owner));
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), version: secret.version };
}

/** The key, in memory only. Throws when the secret, the owner or a single byte doesn't match. */
export function unseal(sealed: Sealed, owner: Owner): string {
  const secret = [readSecret("AI_KEYS_SECRET"), readSecret("AI_KEYS_SECRET_OLD")].find((candidate) => candidate?.version === sealed.version);
  if (!secret) throw new Error("The secret this key was sealed with is gone");
  const decipher = createDecipheriv("aes-256-gcm", secret.key, Buffer.from(sealed.iv, "base64"));
  decipher.setAAD(context(owner));
  decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(sealed.ciphertext, "base64")), decipher.final()]).toString("utf8");
}

/** Sealed with a secret that's since been replaced, so it should be sealed again with the current one. */
export function needsResealing(sealed: Pick<Sealed, "version">): boolean {
  const current = readSecret("AI_KEYS_SECRET");
  return current !== null && sealed.version !== current.version;
}
