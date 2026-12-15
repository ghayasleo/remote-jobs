-- Which paid plan a subscription is for (see lib/pricing.ts): 'ai-included'
-- tailors CVs on the site's own AI, a set number a month; 'own-key' tailors
-- them on the person's own AI key. Rows from before there were two plans
-- (only the development login's) become 'ai-included'.
alter table subscriptions add column if not exists plan text not null default 'ai-included'
