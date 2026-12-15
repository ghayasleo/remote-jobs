-- Every account gets one free tailored CV on the site's AI key. Those uses are
-- recorded with source 'free' (lib/ai/credits.ts), so the month's spending on
-- the site's key now counts both 'credits' and 'free'; this index covers both.
create index if not exists ai_usage_site_by_time on ai_usage (created_at) where source <> 'own-key';

drop index if exists ai_usage_credits_by_time;
