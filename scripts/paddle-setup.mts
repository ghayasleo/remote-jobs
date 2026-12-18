// Sets up Paddle for the paid plans, in the environment the API key is for
// (sandbox or live): a product for each plan with one monthly price, carrying
// the country prices from lib/plans.ts, and, with --webhook-url, the
// notification destination for the site's webhook.
//
// Safe to run again. It reuses the products and prices it made before (they
// carry custom_data.remotejobs_plan) and the destination with the same URL. A
// price that no longer matches lib/plans.ts is reported, never changed: people
// may already pay it. To change a price, make a new one in Paddle.
//
//   node --env-file=<file with PADDLE_API_KEY> scripts/paddle-setup.mts \
//     [--webhook-url https://remotejobs.ghayasuddin.net/api/paddle/webhook] [--write <env file>]
//
// --write saves PADDLE_PRICE_AI_INCLUDED, PADDLE_PRICE_OWN_KEY and (with
// --webhook-url) PADDLE_WEBHOOK_SECRET into that file, replacing earlier
// values. The secret is never printed.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { PLAN_IDS, PLANS, paddleOverrides, type PlanId, type PriceOverride } from "../lib/plans.ts";

const args = process.argv.slice(2);
const option = (name: string) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const webhookUrl = option("--webhook-url");
const writeTo = option("--write");

const key = process.env.PADDLE_API_KEY?.trim() ?? "";
const environment = key.startsWith("pdl_sdbx_") ? "sandbox" : key.startsWith("pdl_live_") ? "live" : null;
if (!environment) {
  console.error("paddle-setup: PADDLE_API_KEY must be a Paddle API key (pdl_sdbx_… or pdl_live_…) in the --env-file");
  process.exit(1);
}
if (webhookUrl && !/^https:\/\//.test(webhookUrl)) {
  console.error("paddle-setup: --webhook-url must be an https:// address Paddle can reach");
  process.exit(1);
}
const base = environment === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";

type Page<T> = { data: T; meta?: { pagination?: { next?: string; has_more?: boolean } } };

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<Page<T>> {
  const response = await fetch(path.startsWith("https://") ? path : `${base}${path}`, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await response.json().catch(() => null)) as (Page<T> & { error?: { code?: string; detail?: string } }) | null;
  if (!response.ok || !body) {
    throw new Error(`Paddle ${init.method ?? "GET"} ${path}: ${response.status} ${body?.error?.code ?? ""} ${body?.error?.detail ?? ""}`);
  }
  return body;
}

/** Every item of a list, following Paddle's pages. */
async function list<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let next: string | undefined = path;
  while (next) {
    const page: Page<T[]> = await api<T[]>(next);
    items.push(...page.data);
    next = page.meta?.pagination?.has_more ? page.meta.pagination.next : undefined;
  }
  return items;
}

type CustomData = { remotejobs_plan?: string } | null;
type Product = { id: string; name: string; custom_data: CustomData };
type Price = {
  id: string;
  unit_price: { amount: string; currency_code: string };
  unit_price_overrides: PriceOverride[];
  billing_cycle: { interval: string; frequency: number } | null;
  custom_data: CustomData;
};
type NotificationSetting = { id: string; destination: string; endpoint_secret_key: string };

const EVENTS = [
  "subscription.created",
  "subscription.activated",
  "subscription.updated",
  "subscription.canceled",
  "subscription.past_due",
  "subscription.paused",
  "subscription.resumed",
  "subscription.trialing",
];

/** The differences between a price in Paddle and what lib/plans.ts says, in words. */
function drift(plan: PlanId, price: Price): string[] {
  const problems: string[] = [];
  const amount = String(PLANS[plan].price * 100);
  if (price.unit_price.amount !== amount || price.unit_price.currency_code !== "USD") {
    problems.push(`base price is ${price.unit_price.amount} ${price.unit_price.currency_code}, expected ${amount} USD`);
  }
  const key = (overrides: PriceOverride[]) =>
    overrides
      .map((override) => `${[...override.country_codes].sort().join(",")}=${override.unit_price.amount} ${override.unit_price.currency_code}`)
      .sort()
      .join("; ");
  if (key(price.unit_price_overrides ?? []) !== key(paddleOverrides(plan))) problems.push("country prices differ from lib/plans.ts");
  return problems;
}

console.log(`paddle-setup: ${environment}`);
const products = await list<Product>("/products?status=active&per_page=200");
const found: Partial<Record<PlanId, string>> = {};

for (const plan of PLAN_IDS) {
  let product = products.find((item) => item.custom_data?.remotejobs_plan === plan);
  if (!product) {
    product = (
      await api<Product>("/products", {
        method: "POST",
        body: {
          name: `RemoteJobs ${PLANS[plan].name}`,
          tax_category: "saas",
          description:
            plan === "ai-included"
              ? "AI tailoring of your CV for each job you apply to, with tailored CVs included every month."
              : "AI tailoring of your CV for each job you apply to, on your own AI API key.",
          custom_data: { remotejobs_plan: plan },
        },
      })
    ).data;
    console.log(`  made product ${product.id} (${product.name})`);
  } else {
    console.log(`  product ${product.id} (${product.name})`);
  }

  const prices = await list<Price>(`/prices?product_id=${product.id}&status=active&per_page=200`);
  let price = prices.find((item) => item.custom_data?.remotejobs_plan === plan && item.billing_cycle?.interval === "month" && item.billing_cycle.frequency === 1);
  if (!price) {
    price = (
      await api<Price>("/prices", {
        method: "POST",
        body: {
          product_id: product.id,
          description: `${PLANS[plan].name}, monthly`,
          name: "Monthly",
          unit_price: { amount: String(PLANS[plan].price * 100), currency_code: "USD" },
          billing_cycle: { interval: "month", frequency: 1 },
          // Tax included or added as is usual in the buyer's country.
          tax_mode: "location",
          unit_price_overrides: paddleOverrides(plan),
          quantity: { minimum: 1, maximum: 1 },
          custom_data: { remotejobs_plan: plan },
        },
      })
    ).data;
    console.log(`  made price ${price.id} for ${PLANS[plan].name}`);
  } else {
    console.log(`  price ${price.id} for ${PLANS[plan].name}`);
    for (const problem of drift(plan, price)) console.warn(`  warning: ${price.id} ${problem}`);
  }
  found[plan] = price.id;
}

let secret: string | null = null;
if (webhookUrl) {
  const settings = await list<NotificationSetting>("/notification-settings");
  let setting = settings.find((item) => item.destination === webhookUrl);
  if (!setting) {
    setting = (
      await api<NotificationSetting>("/notification-settings", {
        method: "POST",
        body: {
          description: "RemoteJobs subscriptions",
          type: "url",
          destination: webhookUrl,
          subscribed_events: EVENTS,
          include_sensitive_fields: false,
          // In sandbox, the webhook simulator's events too.
          traffic_source: environment === "sandbox" ? "all" : "platform",
        },
      })
    ).data;
    console.log(`  made notification destination ${setting.id} for ${webhookUrl}`);
  } else {
    console.log(`  notification destination ${setting.id} for ${webhookUrl}`);
  }
  secret = setting.endpoint_secret_key;
}

const values: Record<string, string> = {
  PADDLE_PRICE_AI_INCLUDED: found["ai-included"]!,
  PADDLE_PRICE_OWN_KEY: found["own-key"]!,
  ...(secret ? { PADDLE_WEBHOOK_SECRET: secret } : {}),
};

if (writeTo) {
  let text = existsSync(writeTo) ? readFileSync(writeTo, "utf8") : "";
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const pattern = new RegExp(`^${name}=.*$`, "m");
    text = pattern.test(text) ? text.replace(pattern, line) : `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
  }
  writeFileSync(writeTo, text);
  chmodSync(writeTo, 0o600);
  console.log(`paddle-setup: wrote ${Object.keys(values).join(", ")} to ${writeTo}`);
} else {
  console.log("paddle-setup: add these to the site's environment:");
  console.log(`  PADDLE_PRICE_AI_INCLUDED=${values.PADDLE_PRICE_AI_INCLUDED}`);
  console.log(`  PADDLE_PRICE_OWN_KEY=${values.PADDLE_PRICE_OWN_KEY}`);
  if (secret) console.log("  PADDLE_WEBHOOK_SECRET: run again with --write <env file> to save it, or copy it from Paddle > Developer tools > Notifications");
}
