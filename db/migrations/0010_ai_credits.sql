-- Built-in AI credits: tailoring can run on the site's own Anthropic key
-- (lib/ai/credits.ts) instead of a key the person brings. Each use records
-- which it ran on, so a person's included tailored CVs and the site's monthly
-- spending can be counted. Earlier rows all ran on people's own keys.
alter table ai_usage add column if not exists source text not null default 'own-key';

create index if not exists ai_usage_credits_by_time on ai_usage (created_at) where source = 'credits'
