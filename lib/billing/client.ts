"use client";

import { useCallback, useEffect, useState } from "react";
import { useProfile } from "@/lib/auth/client";
import type { PlanId } from "@/lib/pricing";
import type { BillingState, CheckoutConfig } from "./model";

// Paddle's checkout in the browser, on Paddle.js, and the person's billing
// state from /api/billing. Paddle shows the price for the buyer's country
// (the overrides in lib/pricing.ts) and adds tax where it applies.

type PaddleEvent = { name: string; data?: { transaction_id?: string } };

type PaddleJs = {
  Environment: { set(environment: "sandbox"): void };
  Initialize(options: { token: string; eventCallback?: (event: PaddleEvent) => void }): void;
  Checkout: {
    open(options: {
      items: { priceId: string; quantity: number }[];
      customer?: { email: string };
      customData: Record<string, string>;
      settings: { displayMode: "overlay"; theme: "light" | "dark"; variant: "one-page"; allowLogout: boolean };
    }): void;
    close(): void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

// Paddle.js can be initialized once per page, so one listener passes its
// events to whichever checkout is open.
let onPaddleEvent: ((event: PaddleEvent) => void) | null = null;
let loading: Promise<PaddleJs> | null = null;

function loadPaddle(config: CheckoutConfig): Promise<PaddleJs> {
  loading ??= new Promise<PaddleJs>((resolve, reject) => {
    const start = () => {
      const paddle = window.Paddle;
      if (!paddle) return reject(new Error("Paddle.js didn't load"));
      // Before Initialize; without it, Paddle.js uses the live environment.
      if (config.environment === "sandbox") paddle.Environment.set("sandbox");
      paddle.Initialize({ token: config.clientToken, eventCallback: (event) => onPaddleEvent?.(event) });
      resolve(paddle);
    };
    if (window.Paddle) return start();
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = start;
    script.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load Paddle's checkout"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Asks the server to turn the plan on from the finished checkout. Paddle makes
 * the subscription a moment after the payment, so this tries for about 20
 * seconds; after that the webhook turns it on.
 */
async function syncCheckout(transactionId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = await fetch("/api/billing/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ transactionId }),
    }).catch(() => null);
    const body = response?.ok ? ((await response.json()) as { status: "ok" | "pending" }) : null;
    if (body?.status === "ok") return true;
    if (response && !response.ok && response.status !== 502) return false;
    await wait(2000);
  }
  return false;
}

/**
 * Opens Paddle's checkout for a plan. Resolves once the payment has gone
 * through ("on" when the plan is already on, "paid" when it will be in a
 * moment) or the checkout is closed without paying ("closed").
 */
export async function openCheckout(
  config: CheckoutConfig,
  { plan, email, userId, dark }: { plan: PlanId; email: string | null; userId: string; dark: boolean },
): Promise<"on" | "paid" | "closed"> {
  const paddle = await loadPaddle(config);
  return new Promise((resolve) => {
    let completed = false;
    onPaddleEvent = (event) => {
      if (event.name === "checkout.completed" && !completed) {
        completed = true;
        const transactionId = event.data?.transaction_id;
        void (transactionId ? syncCheckout(transactionId) : Promise.resolve(false)).then((on) => {
          paddle.Checkout.close();
          onPaddleEvent = null;
          resolve(on ? "on" : "paid");
        });
      } else if (event.name === "checkout.closed" && !completed) {
        onPaddleEvent = null;
        resolve("closed");
      }
    };
    paddle.Checkout.open({
      items: [{ priceId: config.prices[plan], quantity: 1 }],
      ...(email ? { customer: { email } } : {}),
      // Links the subscription to this account (lib/billing/paddle.ts).
      customData: { user_id: userId },
      // The email stays the account's, so receipts and the account match.
      settings: { displayMode: "overlay", theme: dark ? "dark" : "light", variant: "one-page", allowLogout: !email },
    });
  });
}

const fetchBilling = async (): Promise<BillingState | null> => {
  const response = await fetch("/api/billing", { cache: "no-store" }).catch(() => null);
  return response?.ok ? ((await response.json()) as BillingState) : null;
};

/** The person's billing state, fetched again when they sign in or out. Null while loading. */
export function useBilling() {
  const signedIn = useProfile() !== null;
  const [state, setState] = useState<BillingState | null>(null);
  useEffect(() => {
    let current = true;
    void fetchBilling().then((next) => {
      if (current && next) setState(next);
    });
    return () => {
      current = false;
    };
  }, [signedIn]);
  const reload = useCallback(async () => {
    const next = await fetchBilling();
    if (next) setState(next);
  }, []);
  return { state, reload };
}

/** Sends the person to Paddle's billing page for their plan. False when there's none or Paddle can't be reached. */
export async function openBillingPortal(): Promise<boolean> {
  const response = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
  if (!response?.ok) return false;
  const { url } = (await response.json()) as { url: string };
  window.location.assign(url);
  return true;
}
