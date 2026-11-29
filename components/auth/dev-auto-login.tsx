"use client";

import { useEffect } from "react";
import { notifyAuthChanged, useProfile } from "@/lib/auth/client";
import { readProfile } from "@/lib/auth/profile";

/**
 * Development only: keeps a test user signed in on localhost (see
 * app/api/auth/dev). Mounted by the layout only under `next dev` with
 * NEXT_PUBLIC_DEV_LOGIN=1. It signs in the shared test user only when no one
 * is signed in, so a brand-new user from /api/auth/dev?fresh=1 stays signed in.
 */
export function DevAutoLogin() {
  const profile = useProfile();
  useEffect(() => {
    // The hook reads null on the first render even when someone is signed in; the cookie itself says.
    if (profile || readProfile(document.cookie)) return;
    fetch("/api/auth/dev", { method: "POST" })
      .then((response) => response.ok && notifyAuthChanged())
      .catch(() => {});
  }, [profile]);
  return null;
}
