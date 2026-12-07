"use client";

import { useSyncExternalStore } from "react";
import { ASK_ZONES, CONSENT_KEY, NOT_COUNTED_KEY } from "./google-tags";

// The visitor's analytics cookie choice, kept in this browser.

export type Consent = "granted" | "denied";
type State = { choice: Consent | null; open: boolean };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

function asksFirst() {
  try {
    return ASK_ZONES.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return false;
  }
}

function readChoice(): Consent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

const SERVER: State = { choice: null, open: false };
let state: State | null = null;
const listeners = new Set<() => void>();

function current(): State {
  if (!state) {
    const choice = readChoice();
    state = { choice, open: choice === null && asksFirst() };
  }
  return state;
}

function update(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useConsent() {
  return useSyncExternalStore(subscribe, current, () => SERVER);
}

export function setConsent(choice: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Private mode: the choice still applies to this visit.
  }
  window.gtag?.("consent", "update", { analytics_storage: choice });
  window.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: choice });
  update({ choice, open: false });
}

/** Shows the question again, e.g. from "Cookie choices". */
export function openConsent() {
  update({ ...current(), open: true });
}

/** Whether this browser is left out of analytics (one the admin uses). */
export function isNotCounted() {
  try {
    return localStorage.getItem(NOT_COUNTED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Leaves this browser out of Google Analytics and Clarity from now on (the
 * tag script skips everything when the flag is set). Returns true when tags
 * were already running on this page, so the caller can reload without them.
 */
export function stopCounting(): boolean {
  if (isNotCounted()) return false;
  try {
    localStorage.setItem(NOT_COUNTED_KEY, "1");
  } catch {
    return false;
  }
  return typeof window.gtag === "function" || typeof window.clarity === "function";
}

