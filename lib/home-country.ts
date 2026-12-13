"use client";

import { useSyncExternalStore } from "react";

// The country the visitor says they live in, kept in this browser
// (localStorage) so every job page can answer "can you apply from here?"
// without asking again. Picking "Where I live" on the jobs list sets it too.
// It never leaves the browser.

const STORAGE_KEY = "remote-jobs:country";
const CHANGE_EVENT = "remote-jobs:country-change";

// When storage is blocked (private mode, disabled cookies), the choice lasts until the page closes.
let unsaved = "";

function read(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return unsaved;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** The saved country's slug ("pakistan"), or "" when none is saved (and always on the server). */
export function useHomeCountry(): string {
  return useSyncExternalStore(subscribe, read, () => "");
}

export function setHomeCountry(slug: string) {
  try {
    if (slug) window.localStorage.setItem(STORAGE_KEY, slug);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    unsaved = slug;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
