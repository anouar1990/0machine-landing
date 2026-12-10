"use client";
import { useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import EcosystemBento from "./components/EcosystemBento";
import LiveAiShowcase from "./components/LiveAiShowcase";
import BeforeAfterVectorSection from "./components/BeforeAfterVectorSection";
import VaultShowcaseStrip from "./components/VaultShowcaseStrip";
import Pricing from "./components/Pricing";
import FaqSection from "./components/FaqSection";
import FinalCTA from "./components/FinalCTA";
import { captureUTMs, trackEvent } from "./lib/analytics";

export default function HomeClient() {
  useEffect(() => {
    captureUTMs();
    trackEvent(
      "landing_page_view",
      { page: "home_nanobanana_v2" },
      "landing_page_view"
    );
  }, []);

  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-screen overflow-x-hidden bg-[#090B0A]">
        {/* 1. Alive Hero with Nano Banana Laser Craft Centerpiece */}
        <Hero />
        {/* 2. 4-Card Visual Bento (3D CAD, Sheet Nesting, Design Vault, Workshop OS) */}
        <EcosystemBento />
        {/* 3. Live Interactive Text-to-Vector AI Generator */}
        <LiveAiShowcase />
        {/* 3B. Interactive Before & After Photo-to-Laser CAD Demo */}
        <BeforeAfterVectorSection />
        {/* 4. Physical Laser-Cut Product Strip */}
        <VaultShowcaseStrip />
        {/* 5. Simple 3-Tier Pricing */}
        <Pricing />
        {/* 6. Compact Collapsed SEO FAQ + Glowing Final CTA */}
        <FaqSection />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
