"use client";

import * as React from "react";
import { PageTransition } from "@/components/ui/motion";
import { HeroPipelineSection } from "@/components/landing/HeroPipelineSection";
import { ProductShowcaseSection } from "@/components/landing/ProductShowcaseSection";
import { MotionBentoSection } from "@/components/landing/MotionBentoSection";
import { PrepModeAndStudioSection } from "@/components/landing/PrepModeAndStudioSection";
import { LivePulseSection } from "@/components/landing/LivePulseSection";
import { WeeklyCalendarSection } from "@/components/landing/WeeklyCalendarSection";
import { PricingFaqModalSection } from "@/components/landing/PricingFaqModalSection";

export default function LandingPage() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [presetSummary, setPresetSummary] = React.useState("Crack SDE-1 @ Google");

  const handleOpenCelebration = (summary: string) => {
    setPresetSummary(summary);
    setModalOpen(true);
  };

  return (
    <PageTransition className="w-full bg-[#FCFCFD] text-[#0F172A] overflow-x-hidden">
      <HeroPipelineSection onOpenCelebrationModal={handleOpenCelebration} />
      <ProductShowcaseSection />
      <MotionBentoSection />
      <PrepModeAndStudioSection onBookStudioSlot={handleOpenCelebration} />
      <LivePulseSection />
      <WeeklyCalendarSection />
      <PricingFaqModalSection
        modalOpen={modalOpen}
        presetSummary={presetSummary}
        onCloseModal={() => setModalOpen(false)}
      />
    </PageTransition>
  );
}
