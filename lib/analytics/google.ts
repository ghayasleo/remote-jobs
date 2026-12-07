import "server-only";

import { SignJWT, importPKCS8 } from "jose";

// The read-only service account the admin's analytics screen uses to read
// Google Analytics and Search Console: a Viewer on the GA4 property and a
// restricted user on the Search Console property, nothing else. Its key is in
// GOOGLE_SERVICE_ACCOUNT_KEY, as the JSON Google gives you or that JSON in
// base64 (easier to paste into a host's settings).

type ServiceAccount = { client_email: string; private_key: string; private_key_id?: string };

const SCOPES = [
  "https://www.googleapis.com/auth/analytics.readonly",
  "https://www.googleapis.com/auth/webmasters.readonly",
].join(" ");

export function parseServiceAccount(value: string | undefined): ServiceAccount | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(json) as Partial<ServiceAccount>;
    if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string") return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key, private_key_id: parsed.private_key_id };
  } catch {
    return null;
  }
}

export const hasGoogleAccess = () => parseServiceAccount(process.env.GOOGLE_SERVICE_ACCOUNT_KEY) !== null;

let token: { value: string; expires: number } | null = null;

/** An access token for the service account, reused until five minutes before it expires. */
async function accessToken(): Promise<string> {
  if (token && token.expires > Date.now() + 5 * 60_000) return token.value;
  const account = parseServiceAccount(process.env.GOOGLE_SERVICE_ACCOUNT_KEY);
  if (!account) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY is not set");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: SCOPES })
    .setProtectedHeader({ alg: "RS256", ...(account.private_key_id ? { kid: account.private_key_id } : {}) })
    .setIssuer(account.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(await importPKCS8(account.private_key, "RS256"));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !body.access_token) throw new Error(`Google sign-in failed: ${body.error_description ?? response.status}`);
  token = { value: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return token.value;
}

/** POSTs JSON to a Google API as the service account. */
export async function googlePost<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await response.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(json.error?.message ?? `Google API error ${response.status}`);
  return json;
}
