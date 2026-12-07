// Google Tag Manager, Google Analytics 4 and Microsoft Clarity, switched on by
// environment variables (see .env.example). All of them follow one cookie
// choice: visitors in the EEA, UK and Switzerland get analytics cookies only
// after they allow them, and ad storage is always off because the site shows
// no ads. Google applies its defaults by IP (Consent Mode v2); Clarity gets
// the same answer from the visitor's time zone (ASK_ZONES).

import { PROFILE_COOKIE } from "./auth/profile";

const valid = (value: string | undefined, pattern: RegExp) => {
  const id = value?.trim().toUpperCase();
  return id && pattern.test(id) ? id : null;
};

export const parseGtmId = (value: string | undefined) => valid(value, /^GTM-[A-Z0-9]{4,12}$/);
export const parseGaId = (value: string | undefined) => valid(value, /^G-[A-Z0-9]{4,16}$/);
/** A Clarity project ID: ten or so lowercase letters and digits, e.g. zowo24ubxe. */
export const parseClarityId = (value: string | undefined) => {
  const id = value?.trim().toLowerCase();
  return id && /^[a-z0-9]{6,16}$/.test(id) ? id : null;
};

// NEXT_PUBLIC_ values are inlined at build time, so the browser knows them too.
export const GTM_ID = parseGtmId(process.env.NEXT_PUBLIC_GTM_ID);
export const GA_ID = parseGaId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
export const CLARITY_ID = parseClarityId(process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID);
export const ANALYTICS_ENABLED = Boolean(GTM_ID || GA_ID || CLARITY_ID);

export const CONSENT_KEY = "analytics-consent";

/**
 * Set in a browser the site's admin has used: no analytics or Clarity tag
 * loads there, so the admin's own visits, searches and clicks aren't counted.
 * It stays after signing out, so that browser stays uncounted.
 */
export const NOT_COUNTED_KEY = "analytics-not-counted";

/** Where analytics cookies wait for a yes: the EEA, the UK and Switzerland. */
export const CONSENT_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU",
  "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

// Time zones in the EEA, UK and Switzerland (plus the rest of Europe, which
// is harmless): the people we ask before setting analytics cookies. Google
// applies the matching consent default by IP, so for Google this only decides
// who sees the question; Clarity takes its default from it too.
export const ASK_ZONES = /^(Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Faroe|Madeira|Reykjavik)$/;

/** Tags wait for the visitor's first tap, key or scroll, or this long, whichever comes first. */
export const TAGS_DELAY_MS = 6000;

/**
 * The inline script that sets consent defaults and re-applies a saved choice
 * straight away, then loads Tag Manager, GA4 and/or Clarity on the visitor's
 * first interaction (or after TAGS_DELAY_MS), so ~180 KB of tag code never
 * competes with the first paint or the first tap. Clarity's queue exists from
 * the start, so events sent before it loads aren't lost. Nothing loads in a
 * browser the admin uses (NOT_COUNTED_KEY). IDs are validated above, so
 * they're safe to embed.
 */
// The admin flag in the readable profile cookie (lib/auth/profile.ts), which
// Next.js URL-encodes once (older cookies twice).
const ADMIN_CHECK = [
  `try{if(localStorage.getItem(${JSON.stringify(NOT_COUNTED_KEY)})==='1')return;`,
  `var u=document.cookie.match(/(?:^|; )${PROFILE_COOKIE}=([^;]*)/);`,
  "if(u){var p=decodeURIComponent(u[1]);if(p.charAt(0)==='%')p=decodeURIComponent(p);",
  `if(JSON.parse(p).admin===true){localStorage.setItem(${JSON.stringify(NOT_COUNTED_KEY)},'1');return;}}}catch(e){}`,
].join("");

export function googleTagsScript({
  gtmId,
  gaId,
  clarityId = null,
}: {
  gtmId: string | null;
  gaId: string | null;
  clarityId?: string | null;
}) {
  const lines = [
    // In the admin's browser nothing below runs: no consent calls, no tags.
    ADMIN_CHECK,
    "window.dataLayer=window.dataLayer||[];",
    "function gtag(){dataLayer.push(arguments);}",
    "window.gtag=gtag;",
    "var noAds={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};",
    `gtag('consent','default',Object.assign({analytics_storage:'denied',wait_for_update:500,region:${JSON.stringify(CONSENT_REGIONS)}},noAds));`,
    "gtag('consent','default',Object.assign({analytics_storage:'granted'},noAds));",
    "var c=null;",
    `try{c=localStorage.getItem(${JSON.stringify(CONSENT_KEY)});if(c==='granted'||c==='denied')gtag('consent','update',{analytics_storage:c});else c=null;}catch(e){}`,
  ];
  if (clarityId) {
    lines.push(
      "window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};",
      `var ask=false;try{ask=${ASK_ZONES.toString()}.test(Intl.DateTimeFormat().resolvedOptions().timeZone);}catch(e){}`,
      "clarity('consentv2',{ad_Storage:'denied',analytics_Storage:c||(ask?'denied':'granted')});",
    );
  }
  lines.push(
    "function load(src){var s=document.createElement('script');s.async=true;s.src=src;document.head.appendChild(s);}",
    "var started=false;function start(){if(started)return;started=true;",
  );
  if (gaId) {
    lines.push(
      "gtag('js',new Date());",
      `gtag('config',${JSON.stringify(gaId)});`,
      `load('https://www.googletagmanager.com/gtag/js?id=${gaId}');`,
    );
  }
  if (gtmId) {
    lines.push(
      "dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});",
      `load('https://www.googletagmanager.com/gtm.js?id=${gtmId}');`,
    );
  }
  if (clarityId) lines.push(`load('https://www.clarity.ms/tag/${clarityId}');`);
  lines.push(
    "}",
    "['pointerdown','keydown','touchstart','scroll'].forEach(function(e){addEventListener(e,start,{once:true,passive:true,capture:true});});",
    `setTimeout(start,${TAGS_DELAY_MS});`,
  );
  return `(function(){${lines.join("")}})();`;
}
