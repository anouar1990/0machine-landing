import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ParticleField from "../components/ParticleField";
import Link from "next/link";

export const metadata = {
  title: "Delete Your 0Machine Account | 0Machine Planner",
  description:
    "How to permanently delete your 0Machine Planner account and associated data from the web app, Android app, or by email request.",
};

export default function DeleteAccountPage() {
  return (
    <>
      <ParticleField />
      <Navbar />
      <main className="min-h-screen pt-32 pb-24 relative z-10 max-w-4xl mx-auto px-6 text-gray-300">
        <h1 className="text-4xl sm:text-5xl font-bold text-white font-[Outfit] mb-6">
          Delete Your 0Machine Account
        </h1>
        <p className="text-sm text-gray-500 mb-8">
          0Machine Planner · Operated by COOLDELO LABS LLC · Last Updated: January 1, 2027
        </p>

        <div className="space-y-8 text-base leading-relaxed">
          <section className="rounded-xl border border-white/10 bg-[#111113]/80 p-6 space-y-3">
            <h2 className="text-xl font-bold text-white font-[Outfit]">
              Option 1 — Instant In-App Deletion
            </h2>
            <p>You can permanently delete your account and associated data anytime in under a minute:</p>
            <ol className="list-decimal pl-6 space-y-2 text-gray-200">
              <li>
                Open <strong>0Machine Planner</strong> on the web (
                <a
                  href="https://app.0machine.com"
                  className="text-[#FE7733] hover:underline"
                >
                  app.0machine.com
                </a>
                ) or on the <strong>Android app</strong>.
              </li>
              <li>Sign in with the account you want to delete.</li>
              <li>
                Go to <strong>Settings</strong> → <strong>Danger Zone</strong>.
              </li>
              <li>
                Tap <strong>Delete My Account</strong> and confirm.
              </li>
            </ol>
          </section>

          <section className="rounded-xl border border-white/10 bg-[#111113]/80 p-6 space-y-3">
            <h2 className="text-xl font-bold text-white font-[Outfit]">
              Option 2 — Request Deletion by Email
            </h2>
            <p>
              If you cannot access your account, email us from your registered email address:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Email:</strong>{" "}
                <a
                  href="mailto:support@0machine.com?subject=Account%20Deletion%20Request"
                  className="text-[#FE7733] hover:underline"
                >
                  support@0machine.com
                </a>
              </li>
              <li>
                <strong>Subject:</strong> Account Deletion Request
              </li>
              <li>
                <strong>Timeline:</strong> Email deletion requests are processed and completed within{" "}
                <strong>7 days</strong>.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white font-[Outfit]">
              What Data Is Deleted &amp; What Is Retained
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Permanently deleted immediately:</strong> Authentication credentials, profile
                details, saved workshop preferences, materials, orders, quotes, and synced app data.
              </li>
              <li>
                <strong>Subscriptions:</strong> Any active paid subscription associated with your
                account is canceled immediately when you delete your account.
              </li>
              <li>
                <strong>Retained only where legally required:</strong> Tax and billing invoice
                records required for financial/accounting compliance are retained for up to{" "}
                <strong>7 years</strong>, after which they are purged.
              </li>
            </ul>
          </section>

          <section className="pt-2 text-sm text-gray-400">
            Related policies:{" "}
            <Link href="/privacy" className="text-[#FE7733] hover:underline">
              Privacy Policy
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="text-[#FE7733] hover:underline">
              Terms of Service
            </Link>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
