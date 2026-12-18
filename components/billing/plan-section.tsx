"use client";

import { useState } from "react";
import Link from "next/link";
import { CreditCardIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { surface } from "@/components/ui/surface";
import { openBillingPortal, useBilling } from "@/lib/billing/client";
import { planStatusLine } from "@/lib/billing/model";
import { FREE_TAILORED, PLANS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/**
 * The person's plan on the account page. On a Paddle plan, Manage billing opens
 * Paddle's billing page, where they cancel, change their card or get invoices.
 */
export function PlanSection() {
  const { state } = useBilling();
  const [busy, setBusy] = useState(false);
  const plan = state?.plan ?? null;

  const manage = async () => {
    setBusy(true);
    if (!(await openBillingPortal())) {
      setBusy(false);
      toast.error("Paddle's billing page didn't open. Please try again.");
    }
  };

  return (
    <section className={cn(surface, "p-5 sm:p-6")}>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <CreditCardIcon className="size-5 text-muted-foreground" aria-hidden />
        Plan
      </h2>
      {/* Held open while loading, so nothing below moves. */}
      <div className="mt-1 min-h-12">
        {state && (
          <>
            <p className="font-semibold">{plan ? PLANS[plan.id].name : "Free"}</p>
            <p className="text-pretty text-muted-foreground">
              {plan ? planStatusLine(plan) : `The CV tools, Match my CV and ${FREE_TAILORED} tailored CV.`}
            </p>
          </>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {plan?.paddle && (
          <Button className="h-11 rounded-full px-5" disabled={busy} onClick={() => void manage()}>
            Manage billing
          </Button>
        )}
        <Button asChild variant="outline" className="h-11 rounded-full px-5">
          <Link href="/pricing">{plan ? "Change plan" : "See plans"}</Link>
        </Button>
      </div>
    </section>
  );
}
