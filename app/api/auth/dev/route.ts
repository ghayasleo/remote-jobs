import { isSameOrigin, startSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

// Development only: signs this browser in as a test user, so features that
// need an account can be tried on localhost without Google. It works only
// under `next dev` with DEV_LOGIN=1, which lives in .env.development.local
// next to the development database's DATABASE_URL; anywhere else it's a 404.
//
// POST signs in the one shared test user (the layout does this by itself).
// GET /api/auth/dev?fresh=1 signs in a brand-new user instead, to see what
// someone sees right after signing up; signing out goes back to the shared one.

const enabled = () => process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "1";

async function signIn(sub: string, email: string, name: string) {
  const [row] = await db()`
    insert into users (google_sub, email, name, picture)
    values (${sub}, ${email}, ${name}, null)
    on conflict (google_sub) do update set email = excluded.email, name = excluded.name, last_seen_at = now()
    returning id, email, name, picture`;
  await startSession({ id: row.id, email: row.email, name: row.name, picture: row.picture });
  return row as { name: string };
}

export async function POST(request: Request) {
  if (!enabled()) return Response.json({ error: "Not found" }, { status: 404 });
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const row = await signIn("dev:test-user", process.env.DEV_LOGIN_EMAIL || "test@remotejobs.localhost", process.env.DEV_LOGIN_NAME || "Test User");
  return Response.json({ ok: true, name: row.name });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!enabled() || url.searchParams.get("fresh") !== "1") return Response.json({ error: "Not found" }, { status: 404 });
  const tag = Date.now().toString(36);
  await signIn(`dev:new-${tag}`, `new-${tag}@remotejobs.localhost`, "New User");
  const next = url.searchParams.get("next") ?? "";
  return Response.redirect(new URL(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard/cv", url), 303);
}
