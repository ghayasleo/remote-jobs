import Script from "next/script";
import { CLARITY_ID, GA_ID, GTM_ID, googleTagsScript } from "@/lib/google-tags";
import { ConsentBanner } from "./consent-banner";

/** Tag Manager, GA4 and/or Clarity plus the cookie question, when their IDs are set. */
export function GoogleTags() {
  if (!GTM_ID && !GA_ID && !CLARITY_ID) return null;
  return (
    <>
      {/* Consent defaults apply at once; the tags themselves wait for the
          first interaction (see googleTagsScript). */}
      <Script id="google-tags" strategy="afterInteractive">
        {googleTagsScript({ gtmId: GTM_ID, gaId: GA_ID, clarityId: CLARITY_ID })}
      </Script>
      <ConsentBanner />
    </>
  );
}
