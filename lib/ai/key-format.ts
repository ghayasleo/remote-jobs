// Which AI company an API key is for, from how its keys start, so people only
// paste it. Shared by the account page (to name the company as they paste)
// and the server (which checks the key with that company before storing it).

export const PROVIDERS = {
  anthropic: { label: "Anthropic", domain: "anthropic.com", keysAt: "https://console.anthropic.com/settings/keys", keysWhere: "Anthropic Console" },
  openai: { label: "OpenAI", domain: "openai.com", keysAt: "https://platform.openai.com/api-keys", keysWhere: "OpenAI dashboard" },
  google: { label: "Google Gemini", domain: "gemini.google.com", keysAt: "https://aistudio.google.com/apikey", keysWhere: "Google AI Studio" },
  openrouter: { label: "OpenRouter", domain: "openrouter.ai", keysAt: "https://openrouter.ai/settings/keys", keysWhere: "OpenRouter settings" },
} as const;

export const PROVIDER_KEYS = Object.keys(PROVIDERS) as Provider[];

// Claude's ids read as names; other providers' ids are already what people know them by.
const CLAUDE_NAMES: Record<string, string> = {
  "claude-opus-5-5": "Claude Opus 5.5",
  "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "claude-haiku-5-5": "Claude Haiku 5.5",
};
export const modelLabel = (model: string) => CLAUDE_NAMES[model] ?? model;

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
