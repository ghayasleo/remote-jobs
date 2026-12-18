// Counts what people do on the site, beyond page views: applying, saving,
// alerts, signing in. Each event goes to Google Analytics (through Tag
// Manager's Google tag, which reads gtag() commands from the dataLayer) and
// to Microsoft Clarity, where it filters recordings. Both follow the visitor's
// cookie choice. Parameters are about jobs and companies, never about the
// person: no names, emails or CV text.

export type TrackEvent =
  | "job_apply"
  | "save_job"
  | "save_company"
  | "application_status"
  | "create_alert"
  | "login"
  | "logout"
  | "job_search"
  | "set_country"
  | "share"
  | "begin_checkout"
  | "purchase";

type Params = Record<string, string | number | boolean | undefined>;

export function track(event: TrackEvent, params: Params = {}) {
  if (typeof window === "undefined") return;
  const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ""));
  try {
    window.gtag?.("event", event, clean);
    window.clarity?.("event", event);
  } catch {
    // Analytics never gets in the way of what the person was doing.
  }
}
