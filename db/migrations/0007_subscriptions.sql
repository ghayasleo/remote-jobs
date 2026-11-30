-- Paid plans. Rows come from the payment provider's webhooks once checkout is
-- set up (Paddle); until then only the development login adds one (see
-- app/api/auth/dev). A row gives the paid tools (matching a CV to a role,
-- tailoring a copy) while its status is active or trialing and its period
-- hasn't ended. See lib/plan.ts.
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null,
  provider_subscription_id text not null,
  provider_customer_id text,
  status text not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists subscriptions_by_provider on subscriptions (provider, provider_subscription_id);

create index if not exists subscriptions_by_user on subscriptions (user_id)
