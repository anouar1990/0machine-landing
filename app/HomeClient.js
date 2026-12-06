"use client";
import React, { useEffect } from "react";
import Navbar from "./components/Navbar";
import ParticleField from "./components/ParticleField";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import dynamic from "next/dynamic";
import { trackPageView } from "./lib/analytics";

const InsideAppBento = dynamic(() => import("./components/InsideAppBento"), { ssr: true });
const CadGeneratorsShowcase = dynamic(() => import("./components/CadGeneratorsShowcase"), {
  ssr: true,
});
const LaserAiSection = dynamic(() => import("./components/LaserAiSection"), {
  ssr: false,
  loading: () => (
    <div className="py-20 bg-[#0D0E11] flex items-center justify-center min-h-[260px]">
      <div className="w-8 h-8 rounded-full border-2 border-[#FE7733] border-t-transparent animate-spin" />
    </div>
  ),
});
const DesignsVault = dynamic(() => import("./components/DesignsVault"), { ssr: true });
const SocialProof = dynamic(() => import("./components/SocialProof"), { ssr: true });
const Pricing = dynamic(() => import("./components/Pricing"), { ssr: true });
const FinalCTA = dynamic(() => import("./components/FinalCTA"), { ssr: true });

export default function HomeClient() {
  useEffect(() => {
    trackPageView(window.location.pathname);
  }, []);

  return (
    <>
      <ParticleField />
      <Navbar />
      <main className="min-h-screen overflow-x-hidden bg-[#0E100F]">
        <Hero />
        <InsideAppBento />
        <CadGeneratorsShowcase />
        <LaserAiSection />
        <DesignsVault />
        <SocialProof />
        <Pricing />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
