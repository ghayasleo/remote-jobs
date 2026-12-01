import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keyHint, readKey } from "@/lib/ai/key-format";
import { needsResealing, seal, unseal, vaultReady } from "@/lib/ai/vault";

const owner = { userId: "1f0c6a52-0000-4000-8000-000000000001", provider: "anthropic" };
const KEY = `sk-ant-api03-${"a".repeat(90)}`;
const secret = () => randomBytes(32).toString("base64");

describe("the key vault", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.AI_KEYS_SECRET = secret();
    delete process.env.AI_KEYS_SECRET_OLD;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("gives back the key it sealed, and stores nothing readable", () => {
    const sealed = seal(KEY, owner);
    expect(unseal(sealed, owner)).toBe(KEY);
    const stored = JSON.stringify(sealed);
    expect(stored).not.toContain("sk-ant");
    expect(Buffer.from(sealed.ciphertext, "base64").toString("utf8")).not.toContain("sk-ant");
  });

  it("uses a fresh IV every time", () => {
    expect(seal(KEY, owner).iv).not.toBe(seal(KEY, owner).iv);
    expect(seal(KEY, owner).ciphertext).not.toBe(seal(KEY, owner).ciphertext);
  });

  it("refuses a changed byte", () => {
    const sealed = seal(KEY, owner);
    const bytes = Buffer.from(sealed.ciphertext, "base64");
    bytes[0] ^= 1;
    expect(() => unseal({ ...sealed, ciphertext: bytes.toString("base64") }, owner)).toThrow();
    expect(() => unseal({ ...sealed, tag: Buffer.alloc(16).toString("base64") }, owner)).toThrow();
  });

  it("won't open for another account or provider", () => {
    const sealed = seal(KEY, owner);
    expect(() => unseal(sealed, { ...owner, userId: "1f0c6a52-0000-4000-8000-000000000002" })).toThrow();
    expect(() => unseal(sealed, { ...owner, provider: "openai" })).toThrow();
  });

  it("won't open with another secret", () => {
    const sealed = seal(KEY, owner);
    process.env.AI_KEYS_SECRET = secret();
    expect(() => unseal(sealed, owner)).toThrow();
  });

  it("still opens keys sealed with the previous secret after a rotation, and says to seal them again", () => {
    const old = process.env.AI_KEYS_SECRET;
    const sealed = seal(KEY, owner);
    expect(needsResealing(sealed)).toBe(false);
    process.env.AI_KEYS_SECRET_OLD = old;
    process.env.AI_KEYS_SECRET = secret();
    expect(unseal(sealed, owner)).toBe(KEY);
    expect(needsResealing(sealed)).toBe(true);
  });

  it("refuses to work without a proper secret", () => {
    delete process.env.AI_KEYS_SECRET;
    expect(vaultReady()).toBe(false);
    expect(() => seal(KEY, owner)).toThrow("AI_KEYS_SECRET is not set");
    process.env.AI_KEYS_SECRET = "too-short";
    expect(vaultReady()).toBe(false);
    expect(() => seal(KEY, owner)).toThrow(/32 random bytes/);
  });
});

describe("reading a pasted key", () => {
  it("names the company from how the key starts", () => {
    expect(readKey(` ${KEY} `)).toEqual({ ok: true, provider: "anthropic", key: KEY });
    expect(readKey(`sk-or-v1-${"b".repeat(64)}`)).toMatchObject({ ok: true, provider: "openrouter" });
    expect(readKey(`AIza${"c".repeat(35)}`)).toMatchObject({ ok: true, provider: "google" });
    expect(readKey(`sk-proj-${"d".repeat(120)}`)).toMatchObject({ ok: true, provider: "openai" });
  });

  it("refuses admin keys, subscription tokens and things that aren't keys", () => {
    expect(readKey(`sk-ant-admin01-${"e".repeat(80)}`).ok).toBe(false);
    expect(readKey(`sk-admin-${"f".repeat(80)}`).ok).toBe(false);
    expect(readKey(`sk-ant-oat01-${"g".repeat(80)}`).ok).toBe(false);
    expect(readKey("hello world, not a key at all").ok).toBe(false);
    expect(readKey("").ok).toBe(false);
  });

  it("shows only the last four characters", () => {
    expect(keyHint(KEY)).toBe("aaaa");
  });
});
