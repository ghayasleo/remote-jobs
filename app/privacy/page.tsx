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
    <LegalPage title="Privacy policy" updated={CV_MAKER_ENABLED ? "18 December 2026" : "14 December 2026"}>
      <LegalSection title="The short version">
        <p>
          RemoteJobs is free to browse without an account. Saving jobs and companies, the application tracker and job
          alerts need you to sign in with Google, and we keep only what those features need. We don&apos;t sell your data or show ads.
        </p>
        <p>
          If you use the CV tools, your CVs stay in your account, only you see them, and you can delete them at any time.
        </p>
      </LegalSection>

      <LegalSection title="Who runs RemoteJobs">
        <p>
          RemoteJobs is built and run by {MAKER.legalName}. For anything about your data, email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </LegalSection>

      <LegalSection title="When you browse without signing in">
        <ul>
          <li>
            Your filter choices are kept in your browser, on your device. We can&apos;t see them.
          </li>
          <li>
            Google Analytics counts visits and what people do here, such as the pages they open, the jobs they save and
            the Apply buttons they press. Microsoft Clarity records how pages are used (clicks, scrolling and mouse
            movement) so we can fix what&apos;s confusing; it hides what you type, and your dashboard and account details.
          </li>
          <li>
            In the EEA, the UK and Switzerland they set cookies only if you allow them in the cookie banner; elsewhere
            they&apos;re on unless you decline. You can change your answer any time with &ldquo;Cookie choices&rdquo;.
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

      <LegalSection title="Your CVs">
        {!CV_MAKER_ENABLED && <p>The CV tools aren&apos;t open yet. When they are, this is how they handle your CVs.</p>}
        <p>
          <strong>Where they&apos;re stored.</strong> In your account, in our database: Neon, on Amazon&apos;s servers in
          the eastern United States. When you import a file, it&apos;s read in your browser and only the details that go
          into your CV are saved; the file itself isn&apos;t uploaded. PDFs are made in your browser too.
        </p>
        <p>
          <strong>Who can see them.</strong> Only you. They&apos;re never shown to employers or other users, never sold,
          and we never use them to train AI. Neon and Hostinger store and run them for us and process them only to do that. We
          open a CV only if you ask us for help with it, and our server logs don&apos;t contain CVs.
        </p>
        <p>
          <strong>How long they&apos;re kept.</strong> Until you delete them. On{" "}
          <Link href="/dashboard/cv">Your CVs</Link>, delete a tailored copy, or all your CVs at once; deleting your
          account deletes them too. Deleted CVs are gone from the database right away, and from its short recovery
          history within a day.
        </p>
      </LegalSection>

      <LegalSection title="AI tailoring">
        <p>
          Tailoring rewrites a CV for one job with AI. It runs on Claude Sonnet 5.5 through our own Anthropic account,
          unless you add your own API key from Anthropic, OpenAI, Google or OpenRouter; then it runs on yours.
        </p>
        <p>
          <strong>What&apos;s sent, and when.</strong> Only when you ask to tailor a CV: your CV without your name
          and contact details (email, phone and links), and the job posting. They go from our server
          to Anthropic, or to the company your own key is for. What that company does with them is up to its terms:{" "}
          <a href="https://www.anthropic.com/legal/commercial-terms">Anthropic</a>,{" "}
          <a href="https://openai.com/enterprise-privacy/">OpenAI</a>,{" "}
          <a href="https://ai.google.dev/gemini-api/terms">Google</a> and{" "}
          <a href="https://openrouter.ai/privacy">OpenRouter</a>.
        </p>
        <p>
          <strong>What we keep.</strong> The tailored copy, saved to your account like your other CVs, and how many
          tokens each request used, with which model, to count your included CVs. Not the request itself.
        </p>
        <p>
          <strong>Your own key.</strong> Encrypted (AES-256), with a secret that isn&apos;t kept in our database, so a
          copy of the database alone can&apos;t reveal it. We never show it again, only which company it&apos;s for and
          its last four characters, and it&apos;s never in our logs. Our server decrypts it only for the request you
          asked for. Remove it on the <Link href="/dashboard/cv/ai">AI tailoring</Link> page, or delete your account, and
          it&apos;s deleted right away.
        </p>
      </LegalSection>

      {CV_MAKER_ENABLED && (
        <LegalSection title="Payments">
          <p>
            If you buy a paid plan, Paddle, our reseller and merchant of record, handles the payment. Your card or other
            payment details and your billing address go to Paddle, not to us, and{" "}
            <a href="https://www.paddle.com/legal/privacy">Paddle&apos;s privacy notice</a> covers them.
          </p>
          <p>
            We send Paddle your email address and your account ID, so the plan is linked to your account. Paddle tells
            us which plan you have, its status and billing dates, and Paddle&apos;s IDs for you and your subscription.
            That&apos;s all we store about payments; we never see your card details. Paddle keeps its records of your
            purchases as tax law requires, even after you delete your account here.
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
          <li>Your cookie choice, and the Google Analytics and Microsoft Clarity cookies described above.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who else handles data">
        <p>
          We use a few services to run the site: Hostinger (hosting), Neon (the database, in the United States), Google
          (sign-in and Google Analytics) and Microsoft (Clarity){CV_MAKER_ENABLED ? ", and Paddle for payments" : ""}. They
          process data only to provide those services. When you tailor a CV with AI, it also goes to Anthropic, or to the
          company your own AI key is for, as described above.
        </p>
      </LegalSection>

      <LegalSection title="Job and company information">
        <p>
          Job listings come from employers&apos; own public job boards, and company profiles from the community-run{" "}
          <a href="https://github.com/remoteintech/remote-jobs">remoteintech/remote-jobs</a> list or companies&apos; own
          websites. They describe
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
