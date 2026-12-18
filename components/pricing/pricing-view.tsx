"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { CountrySelect } from "@/components/jobs/country-select";
import { Button } from "@/components/ui/button";
import { surface } from "@/components/ui/surface";
import { CREDITS_MODEL_LABEL } from "@/lib/ai/credits-model";
import { PROVIDERS } from "@/lib/ai/key-format";
import { track } from "@/lib/analytics/track";
import { openSignIn } from "@/lib/auth/client";
import { openCheckout, useBilling } from "@/lib/billing/client";
import { confirmAction } from "@/lib/confirm";
import { setHomeCountry, useHomeCountry } from "@/lib/home-country";
import { countryFromSlug } from "@/lib/jobs";
import { FREE_TAILORED, LOCAL_PRICES, PLANS, TAILORED_PER_MONTH, canBuyFrom, hasLowerPrice, lowerPriceRegionList, priceLabel, type PlanId } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const providers = Object.values(PROVIDERS).map((provider) => provider.label);
const providerList = `${providers.slice(0, -1).join(", ")} or ${providers.at(-1)}`;

// What both plans add besides tailoring (lib/matches/).
const EXTRAS = [
  "A list of open jobs that fit your CV, with why, updated every hour",
  "A notification within the hour when a matching job opens",
  "A notice when a job you saved closes",
];

const DETAILS: Record<PlanId, { summary: string; points: string[] }> = {
  "ai-included": {
    summary: `${TAILORED_PER_MONTH} tailored CVs a month. No API key needed.`,
    points: [
      `Tailoring by ${CREDITS_MODEL_LABEL}`,
      `Add your own AI key any time for more. It doesn’t use your ${TAILORED_PER_MONTH}.`,
      ...EXTRAS,
    ],
  },
  "own-key": {
    summary: "Tailoring runs on your own API key, so your AI provider bills you, usually a few cents a CV.",
    points: ["No monthly limit on tailored CVs", `A key from ${providerList}`, ...EXTRAS],
  },
};

const india = LOCAL_PRICES.IN;

/**
 * The two paid plans with prices for the visitor's country, picked once and
 * kept in this browser, as on job pages. Without one, the standard prices.
 * Each plan's button signs the visitor in, opens Paddle's checkout, or
 * switches their plan; Paddle shows the final price, with tax where it
 * applies, for the country in the buyer's address.
 */
export function PricingView() {
  const slug = useHomeCountry();
  const country = countryFromSlug(slug);
  const lower = hasLowerPrice(country?.name);
  const buyable = canBuyFrom(country?.name);
  const { state, reload } = useBilling();
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const [busy, setBusy] = useState<PlanId | null>(null);
  const current = state?.plan?.id ?? null;

  const pick = (next: string) => {
    setHomeCountry(next);
    // Counts that prices are looked up by country; the country itself isn't sent.
    if (next) track("set_country", { from: "pricing" });
  };

  const choose = async (plan: PlanId) => {
    if (!state?.checkout) return;
    if (!state.signedIn || !state.userId) return openSignIn(`Sign in to choose ${PLANS[plan].name}. Your plan is kept in your account.`);
    setBusy(plan);
    track("begin_checkout", { plan });
    try {
      const result = await openCheckout(state.checkout, { plan, email: state.email, userId: state.userId, dark: resolvedTheme === "dark" });
      if (result === "closed") return;
      track("purchase", { plan });
      await reload();
      toast(result === "on" ? `${PLANS[plan].name} is on` : `Payment received. ${PLANS[plan].name} will be on in a minute.`);
      router.push("/dashboard/cv");
    } catch {
      toast.error("Paddle's checkout didn't open. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const switchTo = async (plan: PlanId) => {
    const upgrade = plan === "ai-included";
    const ok = await confirmAction({
      title: `Switch to ${PLANS[plan].name}?`,
      description: upgrade
        ? "You pay the difference for the rest of this billing month now, and the new price from your next renewal."
        : "What’s left of this billing month on AI included is credited to your next payments, and the new price applies from your next renewal.",
      confirmLabel: "Switch",
    });
    if (!ok) return;
    setBusy(plan);
    const response = await fetch("/api/billing/change", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    }).catch(() => null);
    setBusy(null);
    if (response?.ok) {
      await reload();
      toast(`You’re on ${PLANS[plan].name}`);
    } else {
      const body = (await response?.json().catch(() => null)) as { error?: string } | null;
      toast.error(body?.error ?? "That didn’t work. Please try again.");
    }
  };

  const action = (plan: PlanId) => {
    const className = "h-11 w-full rounded-full";
    if (!state) return <Button className={className} disabled>{`Choose ${PLANS[plan].name}`}</Button>;
    if (current === plan) {
      return (
        <Button asChild variant="outline" className={className}>
          <Link href="/dashboard/account">Your plan</Link>
        </Button>
      );
    }
    if (!state.checkout) return null;
    if (current) {
      return (
        <Button variant="outline" className={className} disabled={busy !== null} onClick={() => void switchTo(plan)}>
          {`Switch to ${PLANS[plan].name}`}
        </Button>
      );
    }
    return (
      <Button className={className} disabled={busy !== null || !buyable} onClick={() => void choose(plan)}>
        {busy === plan ? "Opening checkout…" : `Choose ${PLANS[plan].name}`}
      </Button>
    );
  };

  return (
    <div className="grid gap-6">
      {state && !state.checkout && <p className="text-sm text-muted-foreground">Paid plans aren&apos;t open yet.</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <CountrySelect value={country ? slug : ""} onChange={pick} placeholder="Pick your country" locatedText={(name) => `Prices for ${name}`} />
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {!country
            ? "To see your price."
            : !buyable
              ? `Paddle, which takes the payments, can’t sell to ${country.name}, so the plans can’t be bought from there.`
              : lower
                ? `Lower prices for ${country.name}.`
                : `Prices for ${country.name}.`}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(PLANS) as PlanId[]).map((plan) => (
          <section key={plan} aria-labelledby={`plan-${plan}`} className={cn(surface, "grid content-start gap-4 p-5 sm:p-6")}>
            <div>
              <h2 id={`plan-${plan}`} className="font-semibold">
                {PLANS[plan].name}
              </h2>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tracking-[-0.03em] tabular-nums">{priceLabel(plan, country?.name)}</span>
                <span className="text-sm text-muted-foreground">a month</span>
              </p>
              <p className="mt-2 text-sm text-pretty text-foreground/85">{DETAILS[plan].summary}</p>
            </div>
            <ul className="grid gap-2 border-t pt-4 text-sm">
              {DETAILS[plan].points.map((point) => (
                <li key={point} className="text-pretty">
                  {point}
                </li>
              ))}
            </ul>
            {action(plan)}
          </section>
        ))}
      </div>

      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
        <dt className="font-semibold">Free</dt>
        <dd className="text-pretty text-muted-foreground">
          With an account: make, import and download CVs, Match my CV on any job, and {FREE_TAILORED} tailored CV with{" "}
          {CREDITS_MODEL_LABEL}.
        </dd>
        <dt className="font-semibold">A tailored CV</dt>
        <dd className="text-pretty text-muted-foreground">
          Your CV rewritten for one job. Matching your CV to a job, undoing a change and editing by hand don’t count, and
          nor does a tailoring that fails.
        </dd>
        <dt className="font-semibold">Renews</dt>
        <dd className="text-pretty text-muted-foreground">
          Every month on the day you subscribed, until you cancel. Unused tailored CVs don’t carry over. Cancel any time
          on your account page; the plan stays on until the end of the month you paid for.
        </dd>
        <dt className="font-semibold">Lower prices</dt>
        <dd className="text-pretty text-muted-foreground">
          ${PLANS["ai-included"].lowerPrice} and ${PLANS["own-key"].lowerPrice} a month in {lowerPriceRegionList()}; in
          India, {india.symbol}
          {india.prices["ai-included"]} and {india.symbol}
          {india.prices["own-key"]}.
        </dd>
        <dt className="font-semibold">Payment</dt>
        <dd className="text-pretty text-muted-foreground">
          Through Paddle, which sells the plans for us, takes the payment and adds tax where your country requires it. US
          dollars, or rupees in India.
        </dd>
        <dt className="font-semibold">Refunds</dt>
        <dd className="text-pretty text-muted-foreground">
          A full refund if you ask within 24 hours of your first payment, or longer where the law gives you longer. See{" "}
          <Link href="/terms#paid-plans" className="font-medium text-primary underline-offset-4 hover:underline">
            the terms
          </Link>
          .
        </dd>
      </dl>
    </div>
  );
}
