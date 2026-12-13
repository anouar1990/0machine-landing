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
      { page: "home_v2_preview" },
      "landing_page_view"
    );
  }, []);

  const handleHeroPromptSubmit = (prompt, mode) => {
    setHeroPromptRequest({ prompt, mode, nonce: Date.now() });
  };

  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-screen overflow-x-hidden bg-[#090B0A]">
        {/* 1. VectorWitch-Inspired Hero + Interactive 0Machine Prompt Composer */}
        <HeroComposerV2 onSubmitPrompt={handleHeroPromptSubmit} />
        {/* 2. Two-Tab Platform Showcase (AI & Parametric CAD vs Nesting & Workshop OS) */}
        <ToolkitShowcaseV2 />
        {/* 3. Laser Software & Controller Compatibility Strip */}
        <CompatibilityStripV2 />
        {/* 4. Interactive Draggable Photo-to-Laser Comparison Slider */}
        <PhotoCompareSliderV2 />
        {/* 5. Live Interactive Text-to-Vector AI Generator (#laser-ai) */}
        <LiveAiShowcase heroPromptRequest={heroPromptRequest} />
        {/* 6. Real-World Laser Product Showcase (4 Nano Banana Studio Visuals) */}
        <RealWorldCraftV2 />
        {/* 7. Interactive Workshop OS Previews (Sheet Nesting, Cost Math, Design Vault) */}
        <InteractiveOsPreviewV2 />
        {/* 8. 3-Step Connected Workflow */}
        <HowItWorksV2 />
        {/* 9. Verified 3-Tier Pricing + FAQ + Closing CTA */}
        <Pricing />
        <FaqSection />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
