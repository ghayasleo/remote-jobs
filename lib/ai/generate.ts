import "server-only";

import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { AiAccess } from "./keys";
import { ProviderError, anthropicClient, classify, googleClient, openAiClient } from "./providers";

// One request for an answer in a set JSON shape, on whichever provider the
// person's key is for. The answer is always checked against the schema here,
// whatever the provider promised: anything that doesn't fit is an error, not a
// half-used answer.

export type Usage = { inputTokens: number; outputTokens: number };

// Long enough for the best models to think the rewrite through.
const TIMEOUT = 240_000;

/** JSON Schema as strict modes want it: every property required, no others allowed. */
export function strictSchema(schema: z.ZodType): Record<string, unknown> {
  const visit = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(visit);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) if (key !== "$schema") out[key] = visit(value);
    if (out.type === "object" && out.properties && typeof out.properties === "object") {
      out.required = Object.keys(out.properties);
      out.additionalProperties = false;
    }
    return out;
  };
  return visit(z.toJSONSchema(schema)) as Record<string, unknown>;
}

// Claude models that take a fallback when one declines (Claude Haiku 5.5 has none).
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

async function withClaude<T>(access: AiAccess, system: string, prompt: string, schema: z.ZodType<T>) {
  const response = await anthropicClient(access.key, TIMEOUT).beta.messages.parse({
    model: access.model,
    max_tokens: 16_000,
    system,
    messages: [{ role: "user", content: prompt }],
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
    ...(FALLBACK_MODELS.has(access.model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens" || !response.parsed_output) throw new ProviderError("bad-answer", "anthropic");
  return { data: response.parsed_output as T, usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens } };
}

async function withOpenAi<T>(access: AiAccess & { provider: "openai" | "openrouter" }, system: string, prompt: string, schema: z.ZodType<T>, name: string) {
  const response = await openAiClient(access.provider, access.key, TIMEOUT).chat.completions.create({
    model: access.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name, strict: true, schema: strictSchema(schema) } },
  });
  const text = response.choices[0]?.message?.content;
  const parsed = text ? schema.safeParse(JSON.parse(text)) : null;
  if (!parsed?.success) throw new ProviderError("bad-answer", access.provider);
  return { data: parsed.data, usage: { inputTokens: response.usage?.prompt_tokens ?? 0, outputTokens: response.usage?.completion_tokens ?? 0 } };
}

async function withGemini<T>(access: AiAccess, system: string, prompt: string, schema: z.ZodType<T>) {
  const response = await googleClient(access.key, TIMEOUT).models.generateContent({
    model: access.model,
    contents: prompt,
    config: { systemInstruction: system, responseMimeType: "application/json", responseJsonSchema: strictSchema(schema) },
  });
  const parsed = response.text ? schema.safeParse(JSON.parse(response.text)) : null;
  if (!parsed?.success) throw new ProviderError("bad-answer", "google");
  return { data: parsed.data, usage: { inputTokens: response.usageMetadata?.promptTokenCount ?? 0, outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0 } };
}

/** An answer in `schema`'s shape from the person's own provider and model. Throws ProviderError only. */
export async function generateJson<T>(access: AiAccess, { system, prompt, schema, name }: { system: string; prompt: string; schema: z.ZodType<T>; name: string }): Promise<{ data: T; usage: Usage }> {
  try {
    if (access.provider === "anthropic") return await withClaude(access, system, prompt, schema);
    if (access.provider === "google") return await withGemini(access, system, prompt, schema);
    return await withOpenAi({ ...access, provider: access.provider }, system, prompt, schema, name);
  } catch (error) {
    // A reply that isn't JSON at all is a bad answer, not an outage.
    if (error instanceof SyntaxError) throw new ProviderError("bad-answer", access.provider);
    throw classify(error, access.provider);
  }
}
