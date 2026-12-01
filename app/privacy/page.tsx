import type { Metadata } from "next";
import { CV_MAKER_ENABLED } from "@/lib/features";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { MAKER } from "@/lib/maker";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What RemoteJobs stores, why, and how to delete it. Browsing never needs an account.",
  alternates: { canonical: "/privacy" },
};

const CONTACT = "info@ghayasuddin.net";

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="27 November 2026">
      <LegalSection title="The short version">
        <p>
          RemoteJobs is free to browse without an account. Saving jobs and companies, the application tracker and job
          alerts need you to sign in with Google, and we keep only what those features need. We don&apos;t sell your data or show ads.
        </p>
      </LegalSection>

      <LegalSection title="Who runs RemoteJobs">
        <p>
          RemoteJobs is built and run by {MAKER.name}. For anything about your data, email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </LegalSection>

      <LegalSection title="When you browse without signing in">
        <ul>
          <li>
            Your filter choices are kept in your browser, on your device. We can&apos;t see them.
          </li>
          <li>
            Vercel Web Analytics and Speed Insights count page views and measure loading speed without cookies and without
            identifying you.
          </li>
          <li>
            Google Analytics runs only if you accept analytics cookies in the cookie banner. You can change that any time
            with &ldquo;Cookie choices&rdquo;.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="When you sign in with Google">
        <p>Google tells us your name, email address, profile photo and a Google account ID. We store them, with what you save, to:</p>
        <ul>
          <li>keep your saved jobs and companies, your application tracker and your alerts on your dashboard, on every device;</li>
          <li>send you the job alerts you set up{CV_MAKER_ENABLED ? ";" : "."}</li>
          {CV_MAKER_ENABLED && <li>keep the CVs you make or import, so they&apos;re there when you come back.</li>}
        </ul>
        <p>
          We don&apos;t get your Google password, contacts or anything else in your Google account, and we never post
          anything on your behalf.
        </p>
      </LegalSection>

      <LegalSection title="Job alerts">
        <p>
          If you turn on alerts, your browser gives us a notification address for your device, and we store it with the
          searches you want alerts for. Turn alerts off, or delete your account, and they&apos;re removed.
        </p>
      </LegalSection>

      {CV_MAKER_ENABLED && (
        <LegalSection title="Your CVs">
          <p>
            The CVs you make or import are saved to your account. When you import a file, it&apos;s read in your browser
            and only the details that go into your CV are saved; the file itself isn&apos;t uploaded. The PDF is made in
            your browser too. Delete your account and your CVs go with it.
          </p>
        </LegalSection>
      )}

      {CV_MAKER_ENABLED && (
        <LegalSection title="Your AI key">
          <p>
            Tailoring a CV runs on an API key you add from Anthropic, OpenAI, Google or OpenRouter. We store it encrypted,
            with a secret that isn&apos;t kept in our database, and we never show it again: only which company it&apos;s
            for and its last four characters. We use it only when you ask us to tailor a CV.
          </p>
          <p>
            Then your CV and the job posting are sent, with your key, to the company your key is for, and their terms and
            privacy policy apply to it. We keep how many CVs you tailored and their size, not what was sent. Remove the key,
            or delete your account, and it&apos;s gone.
          </p>
        </LegalSection>
      )}

      <LegalSection title="Cookies">
        <ul>
          <li>
            <code>rj_session</code>: keeps you signed in. Your browser can&apos;t read it; it lasts up to six months.
          </li>
          <li>
            <code>rj_user</code>: your name and photo, so the page can show who&apos;s signed in.
          </li>
          <li>Your cookie choice, and Google Analytics cookies only if you accept them.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who else handles data">
        <p>
          We use a few services to run the site: Vercel (hosting), Neon (the database, in the United States) and Google
          (sign-in, and analytics if you accept it). They process data only to provide those services.
        </p>
      </LegalSection>

      <LegalSection title="Job and company information">
        <p>
          Job listings come from employers&apos; own public job boards, and company profiles from the community-run{" "}
          <a href="https://github.com/remoteintech/remote-jobs">remoteintech/remote-jobs</a> list. They describe
          companies and roles, not you.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your data">
        <p>
          Your account and what&apos;s stored with it stay until you delete them. Delete your account on the{" "}
          <Link href="/dashboard/account">account page</Link> and it&apos;s removed right away, along with everything stored for it.
          Anything saved only in your browser stays there until you clear it.
        </p>
        <p>
          You can also ask for a copy of your data, or for it to be corrected or deleted, by emailing{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>RemoteJobs is for people looking for work, and isn&apos;t meant for anyone under 16.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If this policy changes, the new version will be posted here with a new date.</p>
      </LegalSection>
    </LegalPage>
  );
}
