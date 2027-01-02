"use client";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ParticleField from "../components/ParticleField";

export default function RefundPolicyPage() {
  return (
    <>
      <ParticleField />
      <Navbar />
      <main className="min-h-screen pt-32 pb-24 relative z-10 max-w-4xl mx-auto px-6 text-gray-300">
        <h1 className="text-4xl sm:text-5xl font-bold text-white font-[Outfit] mb-4">
          Refund Policy
        </h1>
        <p className="text-sm text-gray-500 mb-8">Last Updated: January 2, 2027</p>

        <div className="bg-white/5 border border-white/10 border-l-2 border-l-[#FE7733] rounded-xl p-5 mb-8">
          <p className="text-sm sm:text-base text-gray-200 leading-relaxed">
            All 0Machine subscriptions (Starter and Workshop Pro, Monthly and Annual) and AI Credit Packs
            provide instant access to digital software tools and downloadable DXF/SVG files. Because digital
            resources are delivered immediately upon purchase, all sales are final and non-refundable.
          </p>
        </div>

        <div className="space-y-6 text-base leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-white font-[Outfit] mb-3">
              1. No Refunds on Digital Plans and Credit Packs
            </h2>
            <p>
              All paid plans (Starter and Workshop Pro, Monthly and Annual) and one-time AI Credit Packs
              grant immediate access to digital software tools, commercial DXF/SVG design files, and cloud
              workshop features. Because digital resources cannot be returned once delivered, purchases are
              non-refundable and no partial or pro-rata refunds are issued for unused billing periods.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white font-[Outfit] mb-3">
              2. Evaluate Free Before Purchasing
            </h2>
            <p>
              0Machine provides a Free Plan including the laser cost calculator, parametric CAD tools, and
              3 sample design packs so you can evaluate the platform thoroughly before upgrading to a paid
              plan. Please confirm that the features match your workshop needs before completing checkout.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white font-[Outfit] mb-3">
              3. Cancel Anytime to Stop Renewals
            </h2>
            <p>
              Subscriptions renew automatically unless cancelled. You may cancel in one click anytime from
              Settings &rarr; Manage Subscription (Stripe Customer Portal) to stop future renewals. Your paid
              access continues until the end of the current billing period.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white font-[Outfit] mb-3">
              4. Duplicate Charges and Billing Errors
            </h2>
            <p>
              If you experience a verified duplicate charge or a technical billing error, contact{" "}
              <a href="mailto:support@0machine.com" className="text-[#FE7733] hover:underline">
                support@0machine.com
              </a>{" "}
              within 7 days of the charge with your account email and receipt. Confirmed erroneous charges
              will be refunded to the original payment method.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white font-[Outfit] mb-3">
              5. Contact Information
            </h2>
            <div className="mt-3 bg-white/5 p-4 rounded-xl border border-white/5 space-y-1 text-sm">
              <p className="font-semibold text-white">COOLDELO LABS LLC</p>
              <p>Address: 1209 Mountain Rd Pl NE, Ste R, Albuquerque, NM 87110, United States</p>
              <p>Email: support@0machine.com</p>
              <p>Phone: +1 (917) 814-3657</p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
