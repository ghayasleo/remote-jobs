-- Paddle billing (lib/billing/). Each subscription keeps its billing period,
-- so the AI included plan's tailored CVs renew with each payment, a cancel
-- that takes effect at the period's end, which Paddle price it's on, and
-- when Paddle last changed it, so an older webhook never overwrites a newer one.
alter table subscriptions add column if not exists current_period_start timestamptz;
alter table subscriptions add column if not exists cancel_at timestamptz;
alter table subscriptions add column if not exists price_id text;
alter table subscriptions add column if not exists provider_updated_at timestamptz;

-- Paddle webhook events already handled. Paddle delivers each one at least
-- once, so repeats are skipped by event id.
create table if not exists billing_events (
  event_id text primary key,
  event_type text not null,
  received_at timestamptz not null default now()
)
