-- Paid extras: jobs that match a person's main CV, a notification when a new
-- one opens, and a notice when a saved job closes (lib/matches/).

-- What each open remote role's ad asks for, read once from the ad by the
-- hourly snapshot cron and removed when the role closes.
create table if not exists role_profiles (
  job_key text primary key,
  skills jsonb not null default '[]'::jsonb,
  years jsonb not null default '[]'::jsonb,
  rules jsonb not null default '[]'::jsonb,
  read_at timestamptz not null default now()
);

-- Each person's notification choices: new matching jobs 'off', 'daily' or
-- 'hourly', and whether to hear when a saved job closes. Roles posted after
-- last_sent_at are new for the next match notification.
create table if not exists match_settings (
  user_id uuid primary key references users(id) on delete cascade,
  frequency text not null default 'daily',
  closed boolean not null default true,
  last_sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Saved jobs a closing notice has gone out for, so each is said once.
create table if not exists closed_notices (
  user_id uuid not null references users(id) on delete cascade,
  job_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, job_key)
);
