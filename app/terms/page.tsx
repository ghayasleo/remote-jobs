import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { MAKER } from "@/lib/maker";
import { FREE_TAILORED, TAILORED_PER_MONTH } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using RemoteJobs: free job and company information, straight from employers, and the paid CV tailoring plans, with the refund policy.",
  alternates: { canonical: "/terms" },
};

const CONTACT = "info@ghayasuddin.net";

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated={CV_MAKER_ENABLED ? "18 December 2026" : "27 November 2026"}>
      <LegalSection title="The service">
        <p>
          RemoteJobs, run by {MAKER.legalName}, lists remote-friendly tech companies and the remote roles they&apos;re hiring
          for. Browsing, searching and the job and company data are free, and don&apos;t need an account.
          {CV_MAKER_ENABLED &&
            ` With a free account you can also make CVs and match them to jobs; paid plans add AI tailoring of your CV for each job.`}{" "}
          By using the site you agree to these terms.
        </p>
      </LegalSection>

      <LegalSection title="Where the information comes from">
        <p>
          Roles are read from employers&apos; own public job boards and refreshed about every hour. Company profiles come
          from the community-run remoteintech/remote-jobs list, or, for companies not on it, from their own websites. We work to keep both accurate, but roles close, change
          and sometimes have errors. Always check the details on the employer&apos;s own page before you apply.
        </p>
        <p>
          You apply directly with the employer. RemoteJobs isn&apos;t a recruiter, isn&apos;t part of any hiring decision,
          and isn&apos;t responsible for employers&apos; listings or how they hire.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          Browsing doesn&apos;t need an account. Saving jobs and companies, the application tracker and job alerts need
          you to sign in with Google. Keep your Google account secure; you&apos;re responsible for what happens under your
          account. You can delete it any time on the <Link href="/dashboard/account">account page</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Fair use">
        <ul>
          <li>Don&apos;t use RemoteJobs to break the law or to harm, harass or spam anyone.</li>
          <li>
            Don&apos;t overload the site. For bulk access, use the open feeds, <code>/data/jobs.json</code> or the MCP
            server described on <Link href="/ai">Use with AI</Link>.
          </li>
          <li>Don&apos;t try to get into accounts or data that aren&apos;t yours.</li>
        </ul>
        <p>Accounts that break these rules may be suspended or removed.</p>
      </LegalSection>

      {CV_MAKER_ENABLED ? (
        <LegalSection title="Paid plans and refunds" id="paid-plans">
          <p>
            Job and company information will always be free, and so are the CV tools and {FREE_TAILORED} tailored CV with an
            account. The paid plans, AI included and Own AI key, add more AI tailoring and Matches. What each includes and
            costs in your country is on the <Link href="/pricing">Prices</Link> page.
          </p>
          <p>
            <strong>Who sells them.</strong> RemoteJobs and its paid plans are provided by {MAKER.legalName}, an individual.
            Our order process is conducted by our online reseller Paddle.com, the merchant of record for all our orders:
            Paddle takes the payment, adds any sales tax or VAT, sends the receipt and handles billing questions and
            refunds, under{" "}
            <a href="https://www.paddle.com/legal/checkout-buyer-terms">Paddle&apos;s buyer terms</a>.
          </p>
          <p>
            <strong>Billing.</strong> A plan is paid monthly in advance and renews automatically on the same day each
            month until you cancel it. You pay the price shown at checkout for your country. We&apos;ll tell you at least
            30 days before a new price applies to your plan.
          </p>
          <p>
            <strong>Cancelling.</strong> Any time, with Manage billing on your{" "}
            <Link href="/dashboard/account">account page</Link>. The plan stays on until the end of the month you&apos;ve
            paid for and isn&apos;t renewed. Deleting your account cancels a plan at once.
          </p>
          <p>
            <strong>Refunds.</strong> If a plan isn&apos;t for you, ask within 24 hours of your first payment and you get
            all of it back. Renewals aren&apos;t refunded, so cancel before your renewal date to stop the next one. Where
            the law in your country gives you more time or other rights, for example on a first payment in the EU or the
            UK, those apply. To ask, use the link in Paddle&apos;s receipt email or{" "}
            <a href="https://paddle.net">paddle.net</a>, or email us. A refunded plan ends at once.
          </p>
          <p>
            <strong>Switching plans.</strong> On the <Link href="/pricing">Prices</Link> page. Moving to AI included
            charges the difference for the rest of the billing month at once; moving to Own AI key credits it to your
            next payments.
          </p>
          <p>
            <strong>Tailored CVs.</strong> AI included has {TAILORED_PER_MONTH} tailored CVs each billing month; unused
            ones don&apos;t carry over. On Own AI key, tailoring runs on your own key, and the AI company it&apos;s from
            bills you for that use. Tailoring is for your own job applications: automated or bulk use isn&apos;t
            allowed. AI can make mistakes, so check every tailored CV before you send it; you&apos;re responsible for
            what it says.
          </p>
        </LegalSection>
      ) : (
        <LegalSection title="Paid tools">
          <p>
            Job and company information will always be free. If paid career tools are offered later, their price and
            terms will be shown before you buy.
          </p>
        </LegalSection>
      )}

      <LegalSection title="No warranty">
        <p>
          RemoteJobs is provided as it is, without warranties of any kind. To the extent the law allows, we aren&apos;t
          liable for losses from using the site or relying on its information.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          These terms may change; the current version is always on this page. Questions? Email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. See also the <Link href="/privacy">privacy policy</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
