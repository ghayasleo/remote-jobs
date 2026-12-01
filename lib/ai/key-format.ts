// Which AI company an API key is for, from how its keys start, so people only
// paste it. Shared by the account page (to name the company as they paste)
// and the server (which checks the key with that company before storing it).

export const PROVIDERS = {
  anthropic: { label: "Anthropic", keysAt: "https://console.anthropic.com/settings/keys" },
  openai: { label: "OpenAI", keysAt: "https://platform.openai.com/api-keys" },
  google: { label: "Google Gemini", keysAt: "https://aistudio.google.com/apikey" },
  openrouter: { label: "OpenRouter", keysAt: "https://openrouter.ai/settings/keys" },
} as const;

export type Provider = keyof typeof PROVIDERS;

export const isProvider = (value: unknown): value is Provider => typeof value === "string" && value in PROVIDERS;

export type KeyCheck = { ok: true; provider: Provider; key: string } | { ok: false; reason: string };

/**
 * The provider a pasted key is for. Admin and organisation keys are refused:
 * they can manage the whole account, far more than tailoring a CV needs.
 */
export function readKey(input: string): KeyCheck {
  const key = input.trim();
  if (!key) return { ok: false, reason: "Paste your API key." };
  if (key.length < 20 || key.length > 300 || !/^[A-Za-z0-9_\-.]+$/.test(key)) return { ok: false, reason: "That doesn't look like an API key." };
  if (/^sk-ant-admin/.test(key) || /^sk-admin-/.test(key)) return { ok: false, reason: "That's an admin key. Use a regular API key instead." };
  if (/^sk-ant-api/.test(key)) return { ok: true, provider: "anthropic", key };
  if (/^sk-ant-/.test(key)) return { ok: false, reason: "Use an API key from the Anthropic Console (it starts with sk-ant-api)." };
  if (/^sk-or-/.test(key)) return { ok: true, provider: "openrouter", key };
  if (/^AIza/.test(key)) return { ok: true, provider: "google", key };
  if (/^sk-/.test(key)) return { ok: true, provider: "openai", key };
  return { ok: false, reason: "Use a key from Anthropic, OpenAI, Google Gemini or OpenRouter." };
}

/** What's shown of a stored key: its last four characters. */
export const keyHint = (key: string) => key.slice(-4);
