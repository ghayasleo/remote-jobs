-- The AI tools run on an API key the person brings (Anthropic, OpenAI, Google
-- Gemini or OpenRouter). Only the encrypted key is stored: AES-256-GCM with a
-- secret that lives in the server's environment, never here (lib/ai/vault.ts).
-- The last four characters are kept to show which key it is. One per person.
create table if not exists ai_keys (
  user_id uuid primary key references users(id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'openai', 'google', 'openrouter')),
  model text not null,
  ciphertext text not null,
  iv text not null,
  tag text not null,
  key_version text not null,
  hint text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);

-- Each use of the AI tools and each key check, for the person's own count and
-- for limits per hour (so a stolen session can't run up someone's bill fast).
-- No prompts or answers are kept here, only sizes.
create table if not exists ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  provider text,
  model text,
  input_tokens integer,
  output_tokens integer,
  ok boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_by_user on ai_usage (user_id, created_at desc);

-- A tailored CV's fit analysis and the list of what the rewrite changed.
alter table cvs add column if not exists analysis jsonb;

alter table cvs add column if not exists changes jsonb not null default '[]'::jsonb
