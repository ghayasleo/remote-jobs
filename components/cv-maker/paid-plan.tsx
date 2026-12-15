import Link from "next/link";
import { cn } from "@/lib/utils";
import { TAILORED_PER_MONTH } from "@/lib/pricing";

/**
 * Said where AI tailoring needs a paid plan and the person hasn't got one:
 * after their free tailored CV, or to tailor on their own AI key. There's no
 * checkout yet.
 */
export function PaidPlanNote({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-dashed p-4 text-sm text-pretty", className)}>
      <p className="font-semibold">More tailored CVs are part of the paid plans</p>
      <p className="mt-0.5 text-muted-foreground">
        AI included has {TAILORED_PER_MONTH} a month; Own AI key tailors on your own API key. Paid plans aren&apos;t open yet.{" "}
        <Link href="/pricing" className="font-medium text-primary underline-offset-4 hover:underline">
          See prices
        </Link>
      </p>
    </div>
  );
}
