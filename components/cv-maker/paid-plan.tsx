import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Said where the CV tools need the paid plan and the person hasn't got it:
 * the CVs they already made stay readable and downloadable, but making or
 * changing one needs it. There's no checkout yet.
 */
export function PaidPlanNote({ className, hasCvs = true }: { className?: string; hasCvs?: boolean }) {
  return (
    <div className={cn("rounded-2xl border border-dashed p-4 text-sm text-pretty", className)}>
      <p className="font-semibold">Making and editing CVs is part of the paid plan</p>
      <p className="mt-0.5 text-muted-foreground">
        Paid plans aren&apos;t open yet.{hasCvs && " The CVs you already have stay here to read and download."}{" "}
        <Link href="/pricing" className="font-medium text-primary underline-offset-4 hover:underline">
          See prices
        </Link>
      </p>
    </div>
  );
}
