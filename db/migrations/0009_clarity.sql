-- Microsoft Clarity's numbers for each day, as its Data Export API returns
-- them (lib/analytics/clarity.ts). The API only covers the last three days and
-- allows ten calls a day, so a daily job stores each day here and the admin's
-- analytics screen adds them up. Site-wide totals only: nothing about anyone.
create table if not exists clarity_days (
  day date primary key,
  data jsonb not null,
  fetched_at timestamptz not null default now()
)
