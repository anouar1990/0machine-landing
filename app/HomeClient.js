"use client";
import { useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import WorkshopOsSection from "./components/WorkshopOsSection";
import CreateGenerateSection from "./components/CreateGenerateSection";
import OptimizeProductionSection from "./components/OptimizeProductionSection";
import ConnectedWorkflowSection from "./components/ConnectedWorkflowSection";
import BuiltForWorkshopsSection from "./components/BuiltForWorkshopsSection";
import SocialProof from "./components/SocialProof";
import Pricing from "./components/Pricing";
import FaqSection from "./components/FaqSection";
import FinalCTA from "./components/FinalCTA";
import { captureUTMs, trackEvent } from "./lib/analytics";

export default function HomeClient() {
  useEffect(() => {
    captureUTMs();
    trackEvent(
      "landing_page_view",
      { page: "home_ecosystem_v1" },
      "landing_page_view"
    );
  }, []);

  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-screen overflow-x-hidden bg-[#0E100F]">
        {/* Section 1 — Hero */}
        <Hero />
        {/* Section 2 — The Complete Workshop OS */}
        <WorkshopOsSection />
        {/* Section 3 — Create & Generate */}
        <CreateGenerateSection />
        {/* Section 4 — Optimize Production */}
        <OptimizeProductionSection />
        {/* Section 5 — The Connected Workshop Workflow */}
        <ConnectedWorkflowSection />
        {/* Section 6 — Built for Real Workshops */}
        <BuiltForWorkshopsSection />
        {/* Section 7 — Proof & Social Trust */}
        <SocialProof />
        {/* Section 8 — Pricing */}
        <Pricing />
        {/* Section 9 — FAQ */}
        <FaqSection />
        {/* Section 10 — Final CTA */}
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
