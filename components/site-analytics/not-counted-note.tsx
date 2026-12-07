"use client";

import { useSyncExternalStore } from "react";
import { isNotCounted } from "@/lib/consent";

const subscribe = () => () => {};

/** Says whether this browser's visits are left out of the numbers below. */
export function NotCountedNote() {
  const notCounted = useSyncExternalStore(subscribe, isNotCounted, () => null);
  if (notCounted === null) return null;
  return (
    <p className="-mt-5 mb-8 text-sm text-muted-foreground">
      {notCounted
        ? "Your visits in this browser aren’t counted in Google Analytics or Clarity."
        : "Visits in this browser are still counted. Reload the page to stop counting them."}
    </p>
  );
}
