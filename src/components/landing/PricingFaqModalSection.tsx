"use client";

import * as React from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  AnimatedNumber,
  MotionCard,
  MotionTabs,
  TactileButton,
} from "@/components/ui/motion";

type BillingCycle = "monthly" | "yearly";

const PRICING_TIERS = [
  {
    id: "free",
    name: "Free",
    monthlyInr: 0,
    desc: "Explore verified mentors, career services, and your initial 8-dimension readiness check.",
    features: [
      "Initial Career Readiness Assessment",
      "Access to S01–S10 Direct & Smart Match",
      "Up to 1h Prior Free Cancel & Reschedule",
    ],
    ctaLabel: "Start Free",
    href: "/signup",
    highlighted: false,
  },
  {
    id: "pro",
    name: "Pro",
    monthlyInr: 149,
    desc: "Save on every mentorship session with priority IST Smart Match routing & full history.",
    features: [
      "10%–15% Member Discount Across Sessions",
      "Priority Wave-1 Smart Match Routing",
      "Full Action Plan & Score Progression Log",
    ],
    ctaLabel: "Upgrade to Pro",
    href: "/membership",
    highlighted: true,
  },
  {
    id: "elite",
    name: "Elite",
    monthlyInr: 299,
    desc: "Maximum discounts and rapid re-scoring for active placement & tier-1 role switches.",
    features: [
      "20%–25% Deepest Discount + Bundle Stacking",
      "Weekly Readiness Re-scoring & SLA Tracking",
      "Dedicated Support & Urgent Dispute Priority",
    ],
    ctaLabel: "Go Elite",
    href: "/membership",
    highlighted: false,
  },
];

const FAQ_ITEMS = [
  {
    q: "How fast can I book a verified mentor in IST?",
    a: "Mentors can open same-day Uber-style availability windows right from their console, or you can send an instant Smart Match offer starting ~30 minutes from now.",
  },
  {
    q: "What happens if a mentor cancels or misses my session?",
    a: "Your money stays in Razorpay escrow. DreamX never auto-reassigns you—you explicitly choose either a free replacement IST slot or an instant 100% Razorpay refund tracked step by step.",
  },
  {
    q: "Can I cancel or reschedule if my plans change?",
    a: "Yes. Any booking at least 1 hour before start qualifies for 100% full refund cancellation or a free 1-time reschedule at ₹0 additional cost.",
  },
  {
    q: "How are mentors verified before going live publicly?",
    a: "Every mentor completes our 10-step Accreditation flow—corporate work email OTP verification, pedigree timeline review, service-specific rubric qualification, and 48h deliverable SLA sign-off.",
  },
];

export function PricingFaqModalSection({
  modalOpen,
  presetSummary,
  onCloseModal,
}: {
  modalOpen: boolean;
  presetSummary: string;
  onCloseModal: () => void;
}) {
  const [billing, setBilling] = React.useState<BillingCycle>("monthly");
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [goalInput, setGoalInput] = React.useState(presetSummary);
  const [submittedCelebration, setSubmittedCelebration] = React.useState(false);

  React.useEffect(() => {
    setGoalInput(presetSummary);
    setSubmittedCelebration(false);
  }, [presetSummary, modalOpen]);

  const fireCelebration = () => {
    setSubmittedCelebration(true);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      void confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
        colors: ["#6366F1", "#8B5CF6", "#10B981"],
      });
    }
  };

  return (
    <>
      <section id="pricing" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#F9F9FB] border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto space-y-14">
          {/* Transparent INR Pricing */}
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#8B5CF6]">
                  Transparent INR Pricing
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                  Simple plans in ₹, zero hidden surprises.
                </h2>
              </div>

              <MotionTabs
                layoutId="landing-billing-toggle"
                value={billing}
                onChange={setBilling}
                items={[
                  { id: "monthly", label: "Monthly" },
                  { id: "yearly", label: "Yearly (Save 20%)" },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PRICING_TIERS.map((tier) => {
                const effectivePrice =
                  tier.monthlyInr === 0
                    ? 0
                    : billing === "yearly"
                    ? Math.round(tier.monthlyInr * 0.8)
                    : tier.monthlyInr;

                return (
                  <MotionCard
                    key={tier.id}
                    className={`rounded-2xl border p-6 flex flex-col justify-between space-y-6 ${
                      tier.highlighted
                        ? "border-[#6366F1] bg-white ring-2 ring-[#6366F1]/15"
                        : "border-[#E2E8F0] bg-white"
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-extrabold text-[#0F172A]">{tier.name}</h3>
                        {tier.highlighted && (
                          <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4F46E5]">
                            Most Popular
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#0F172A]">
                          <AnimatedNumber value={effectivePrice} prefix="₹" />
                        </span>
                        <span className="text-xs text-[#475569]">/month</span>
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">{tier.desc}</p>

                      <ul className="space-y-2.5 pt-2">
                        {tier.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-xs text-[#0F172A]">
                            <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <TactileButton
                      href={tier.href}
                      variant={tier.highlighted ? "primary" : "secondary"}
                      className="w-full"
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </TactileButton>
                  </MotionCard>
                );
              })}
            </div>
          </div>

          {/* Smooth CSS Grid-Row FAQ Accordion */}
          <div className="max-w-3xl mx-auto space-y-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] text-center">
              Frequently Asked Questions
            </h3>
            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-[#0F172A] hover:bg-[#F9F9FB] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#475569] shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#6366F1]" : ""
                        }`}
                      />
                    </button>
                    <div className="faq-accordion-content" data-open={isOpen}>
                      <div className="faq-accordion-inner">
                        <p className="px-5 pb-4 text-xs sm:text-sm text-[#475569] leading-relaxed">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dark CTA Banner */}
          <MotionCard
            variant="dark"
            className="rounded-3xl bg-[#0F172A] border border-slate-800 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-indigo-300">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>Outcome-Accountable Career Infrastructure</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Ready to convert vague prep into verified offers?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Start your free readiness audit in 2 minutes or join India&apos;s vetted mentor panel earning 80% net payouts in INR.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <TactileButton variant="primary" size="lg" href="/signup">
                <span>Get Started Free</span>
                <ArrowRight className="w-4 h-4" />
              </TactileButton>
              <TactileButton
                variant="secondary"
                size="lg"
                href="/become-a-mentor"
                className="!bg-slate-800 !border-slate-700 !text-white hover:!bg-slate-700"
              >
                <span>Become a Mentor</span>
              </TactileButton>
            </div>
          </MotionCard>
        </div>
      </section>

      {/* Interactive Onboarding / Booking Celebration Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCloseModal}
            className="fixed inset-0 z-[90] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#6366F1] flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-[#0F172A]">
                      {submittedCelebration ? "Match Blueprint Ready!" : "Lock Your Career Match"}
                    </h4>
                    <p className="text-xs text-[#475569]">IST Sync · Razorpay Escrow Protected</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {submittedCelebration ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] p-4 text-xs text-emerald-950 space-y-1">
                    <div className="font-bold">14-Dimension Blueprint Locked</div>
                    <p>
                      Target queued: <strong>{goalInput || "Crack Tier-1 SWE Role"}</strong>. Create or sign into your account to confirm with verified mentors.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <TactileButton href="/signup" className="w-full">
                      <span>Continue to Signup</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </TactileButton>
                    <TactileButton href="/mentors" variant="secondary" className="w-full">
                      <span>Browse Mentors</span>
                    </TactileButton>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="landing-modal-goal"
                      className="block text-xs font-bold text-[#0F172A]"
                    >
                      Selected Career Objective / Slot
                    </label>
                    <input
                      id="landing-modal-goal"
                      type="text"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] px-3.5 py-2.5 text-xs text-[#0F172A] focus:border-[#6366F1] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <TactileButton variant="secondary" size="sm" onClick={onCloseModal}>
                      Cancel
                    </TactileButton>
                    <TactileButton size="sm" onClick={fireCelebration}>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Match &amp; Continue</span>
                    </TactileButton>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
