"use client";
import { useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HeroComposerV2 from "./components/v2/HeroComposerV2";
import ToolkitShowcaseV2 from "./components/v2/ToolkitShowcaseV2";
import CompatibilityStripV2 from "./components/v2/CompatibilityStripV2";
import PhotoCompareSliderV2 from "./components/v2/PhotoCompareSliderV2";
import LiveAiShowcase from "./components/LiveAiShowcase";
import RealWorldCraftV2 from "./components/v2/RealWorldCraftV2";
import InteractiveOsPreviewV2 from "./components/v2/InteractiveOsPreviewV2";
import HowItWorksV2 from "./components/v2/HowItWorksV2";
import Pricing from "./components/Pricing";
import FaqSection from "./components/FaqSection";
import FinalCTA from "./components/FinalCTA";
import { captureUTMs, trackEvent } from "./lib/analytics";

export default function HomeClient() {
  const [heroPromptRequest, setHeroPromptRequest] = useState(null);

  useEffect(() => {
    captureUTMs();
    trackEvent(
      "landing_page_view",
      { page: "home_v2_obsidian" },
      "landing_page_view"
    );
  }, []);

  const handleHeroPromptSubmit = (prompt, mode) => {
    setHeroPromptRequest({ prompt, mode, nonce: Date.now() });
  };

  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-screen overflow-x-hidden bg-[#09090B]">
        <HeroComposerV2 onSubmitPrompt={handleHeroPromptSubmit} />
        <ToolkitShowcaseV2 />
        <CompatibilityStripV2 />
        <PhotoCompareSliderV2 />
        <LiveAiShowcase heroPromptRequest={heroPromptRequest} onSelectSample={handleHeroPromptSubmit} />
        <RealWorldCraftV2 />
        <InteractiveOsPreviewV2 />
        <HowItWorksV2 />
        <Pricing />
        <FaqSection />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
