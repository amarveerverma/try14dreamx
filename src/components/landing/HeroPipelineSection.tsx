"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
} from "lucide-react";
import {
  AnimatedNumber,
  MotionCard,
  MotionTabs,
  TactileButton,
} from "@/components/ui/motion";

type GoalKey = "google" | "aiml" | "ats";

interface GoalPreset {
  id: GoalKey;
  label: string;
  inputPrompt: string;
  targetTag: string;
  dimensionsMatched: string[];
  matchScore: number;
  mentorName: string;
  mentorRole: string;
  serviceName: string;
  priceInr: number;
  istSlot: string;
}

const GOAL_PRESETS: Record<GoalKey, GoalPreset> = {
  google: {
    id: "google",
    label: "Crack SDE-1 @ Google",
    inputPrompt: "3rd-year B.Tech targeting Google L3 DSA + clean architecture proof",
    targetTag: "DSA + System Depth",
    dimensionsMatched: ["Algorithmic Clarity", "Complexity Framing", "Mock Telemetry"],
    matchScore: 96,
    mentorName: "Siddharth Rao",
    mentorRole: "L5 SWE @ Google Bengaluru",
    serviceName: "Technical Mock Interview",
    priceInr: 999,
    istSlot: "Today · 20:00 – 20:45 IST",
  },
  aiml: {
    id: "aiml",
    label: "Switch to AI/ML",
    inputPrompt: "2 YoE backend dev pivoting into applied LLM & ML systems roles",
    targetTag: "RAG + Portfolio Proof",
    dimensionsMatched: ["MLOps Readiness", "Inference Latency", "GitHub Architecture"],
    matchScore: 94,
    mentorName: "Ananya Deshmukh",
    mentorRole: "Staff ML Engineer @ Flipkart",
    serviceName: "System Design & Career Strategy",
    priceInr: 1299,
    istSlot: "Today · 21:00 – 22:00 IST",
  },
  ats: {
    id: "ats",
    label: "ATS Resume Overhaul",
    inputPrompt: "Final-year candidate getting zero shortlists on product hiring drives",
    targetTag: "X-Y-Z Bullet Rewrite",
    dimensionsMatched: ["Impact Quantification", "ATS Keyword Signal", "48h Line Audit"],
    matchScore: 98,
    mentorName: "Kabir Malhotra",
    mentorRole: "Hiring Panelist @ Razorpay",
    serviceName: "Deep Resume Review",
    priceInr: 499,
    istSlot: "Today · 19:30 – 20:15 IST",
  },
};

const MARQUEE_COMPANIES = [
  "Google",
  "Razorpay",
  "Uber",
  "Flipkart",
  "Atlassian",
  "Microsoft",
  "Stripe",
  "Zerodha",
  "CRED",
  "Swiggy",
];

export function HeroPipelineSection({
  onOpenCelebrationModal,
}: {
  onOpenCelebrationModal: (presetGoal: string) => void;
}) {
  const [activeGoal, setActiveGoal] = React.useState<GoalKey>("google");
  const goal = GOAL_PRESETS[activeGoal];

  return (
    <section
      id="hero-pipeline"
      className="relative overflow-hidden pt-6 sm:pt-10 pb-14 sm:pb-20 px-4 sm:px-6 lg:px-10"
    >
      {/* Subtle Ambient Background Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[960px] h-[420px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.16) 0%, rgba(139,92,246,0.10) 45%, transparent 75%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto space-y-10 sm:space-y-12">
        {/* Hero Copy Block */}
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/25 bg-[#EEF2FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#6366F1] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#6366F1]" />
            </span>
            <span>Now matching across 14 AI dimensions · IST Auto-Sync</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-[#0F172A] leading-[1.08]">
            The right help at every{" "}
            <span className="bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-[#4F46E5] bg-clip-text text-transparent">
              stage of your career.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[#475569] max-w-2xl mx-auto leading-relaxed">
            Turn vague career prep into measurable proof. Run an 8-dimension readiness check, match instantly in IST with 10-step accredited practitioners, and receive structured 48-hour action plans backed by Razorpay escrow.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <TactileButton
              variant="primary"
              size="lg"
              onClick={() => onOpenCelebrationModal(goal.label)}
            >
              <Sparkles className="w-4 h-4" />
              <span>Run Free Career Match</span>
            </TactileButton>

            <TactileButton variant="secondary" size="lg" href="/mentors">
              <span>Explore Verified Mentors</span>
              <ArrowRight className="w-4 h-4 text-[#6366F1]" />
            </TactileButton>
          </div>
        </div>

        {/* Interactive Goal Switcher Pills */}
        <div className="flex flex-col items-center gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            Pick a live goal to watch the 3-stage pipeline adapt
          </span>
          <MotionTabs
            layoutId="hero-goal-switcher"
            value={activeGoal}
            onChange={setActiveGoal}
            items={[
              { id: "google", label: "Crack SDE-1 @ Google" },
              { id: "aiml", label: "Switch to AI/ML" },
              { id: "ats", label: "ATS Resume Overhaul" },
            ]}
          />
        </div>

        {/* 3-Stage Animated Pipeline */}
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 lg:gap-2 items-stretch">
          {/* Stage 1: Goal Input */}
          <MotionCard className="lg:col-span-3 rounded-2xl bg-white border border-[#E2E8F0] p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#6366F1] bg-[#EEF2FF] px-2.5 py-1 rounded-full">
                <Target className="w-3.5 h-3.5" />
                01 · Goal Input
              </span>
              <span className="text-[11px] font-mono text-[#475569]">{goal.targetTag}</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`s1-${goal.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-2.5"
              >
                <div className="rounded-xl bg-[#F9F9FB] border border-[#E2E8F0] p-3 text-xs text-[#0F172A] leading-relaxed font-medium">
                  &ldquo;{goal.inputPrompt}&rdquo;
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#475569]">
                  <span>Target Currency</span>
                  <span className="font-mono font-semibold text-[#0F172A]">INR (₹)</span>
                </div>
              </motion.div>
            </AnimatePresence>
          </MotionCard>

          {/* Animated SVG Connector 1 -> 2 */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center" aria-hidden="true">
            <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
              <motion.path
                d="M2 12 H54"
                stroke="#6366F1"
                strokeWidth="2"
                strokeDasharray="5 5"
                animate={{ strokeDashoffset: [0, -20] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
              />
              <path
                d="M50 7 L58 12 L50 17"
                stroke="#8B5CF6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Stage 2: 14-Dim AI Smart Match */}
          <MotionCard className="lg:col-span-3 rounded-2xl bg-white border border-[#6366F1]/35 p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#7C3AED] bg-[#F5F3FF] px-2.5 py-1 rounded-full">
                <Cpu className="w-3.5 h-3.5" />
                02 · 14-Dim AI Match
              </span>
              <span className="font-mono text-xs font-extrabold text-[#10B981]">
                <AnimatedNumber value={goal.matchScore} suffix="% Fit" />
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`s2-${goal.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-2"
              >
                {goal.dimensionsMatched.map((dim) => (
                  <div
                    key={dim}
                    className="flex items-center justify-between rounded-lg bg-[#F9F9FB] border border-[#E2E8F0] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-medium text-[#0F172A]">{dim}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>
          </MotionCard>

          {/* Animated SVG Connector 2 -> 3 */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center" aria-hidden="true">
            <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
              <motion.path
                d="M2 12 H54"
                stroke="#8B5CF6"
                strokeWidth="2"
                strokeDasharray="5 5"
                animate={{ strokeDashoffset: [0, -20] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
              />
              <path
                d="M50 7 L58 12 L50 17"
                stroke="#10B981"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Stage 3: IST Google Meet + Razorpay Escrow */}
          <MotionCard className="lg:col-span-3 rounded-2xl bg-white border border-[#E2E8F0] p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#065F46] bg-[#ECFDF5] px-2.5 py-1 rounded-full">
                <Video className="w-3.5 h-3.5" />
                03 · Meet + Escrow
              </span>
              <span className="font-mono text-xs font-extrabold text-[#0F172A]">
                <AnimatedNumber value={goal.priceInr} prefix="₹" />
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`s3-${goal.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-2.5"
              >
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">{goal.mentorName}</p>
                  <p className="text-[11px] text-[#475569]">{goal.mentorRole}</p>
                </div>
                <div className="rounded-xl bg-[#EEF2FF] border border-[#6366F1]/25 p-2.5 text-[11px] space-y-1">
                  <div className="font-bold text-[#4F46E5] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{goal.istSlot}</span>
                  </div>
                  <div className="text-[#475569] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Razorpay Escrow · 48h Report SLA</span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </MotionCard>
        </div>

        {/* Social Proof Bar + Mentor-Company Marquee */}
        <div className="pt-2 space-y-5">
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-[#475569] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
              <span><strong className="text-[#0F172A]">100% Verified</strong> Corporate Work Email Mentors</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#6366F1]" />
              <span><strong className="text-[#0F172A]">Razorpay Escrow</strong> Protection on Every INR Booking</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#8B5CF6]" />
              <span><strong className="text-[#0F172A]">48h Deliverable SLA</strong> · Asia/Kolkata (IST)</span>
            </span>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white py-3.5">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-white to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-white to-transparent z-10" />
            <div className="animate-marquee items-center gap-10 px-6">
              {[...MARQUEE_COMPANIES, ...MARQUEE_COMPANIES].map((company, idx) => (
                <div
                  key={`${company}-${idx}`}
                  className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-[#475569] shrink-0"
                >
                  <span className="w-2 h-2 rounded-full bg-[#6366F1]/40" />
                  <span className="uppercase">{company}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
