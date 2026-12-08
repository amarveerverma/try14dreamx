"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Sliders,
  Sparkles,
} from "lucide-react";
import {
  AnimatedNumber,
  MotionCard,
  MotionTabs,
  TactileButton,
} from "@/components/ui/motion";

type PrepModeKey = "quick" | "deep" | "sprint" | "placement";

interface PrepModeConfig {
  id: PrepModeKey;
  label: string;
  durationLabel: string;
  targetScore: number;
  deliverables: string[];
  aiNote: string;
  recommendedMentorId: string;
}

const PREP_MODES: Record<PrepModeKey, PrepModeConfig> = {
  quick: {
    id: "quick",
    label: "Quick Audit",
    durationLabel: "45m + 48h X-Ray",
    targetScore: 78,
    deliverables: [
      "ATS keyword & X-Y-Z metric diagnostic",
      "Top 3 high-impact resume bullet rewrites",
      "Recorded 48h scorecard in your dashboard",
    ],
    aiNote:
      "AI Recommendation: Best when you have applications closing tonight and need rapid Resume X-Ray lift before submitting.",
    recommendedMentorId: "kabir",
  },
  deep: {
    id: "deep",
    label: "Deep Review",
    durationLabel: "2 IST Sessions · 1 Week",
    targetScore: 86,
    deliverables: [
      "Full resume + LinkedIn + GitHub Proof Audit",
      "Architecture README & capstone polish checklist",
      "1-time free reschedule up to 1h before session",
    ],
    aiNote:
      "AI Recommendation: Targets Proof-of-Work and LinkedIn inbound signal together for stronger Tier-1 shortlists.",
    recommendedMentorId: "ananya",
  },
  sprint: {
    id: "sprint",
    label: "Mock Sprint",
    durationLabel: "3 Live Loops · 2 Weeks",
    targetScore: 91,
    deliverables: [
      "Timed DSA + High-Level Design whiteboard simulation",
      "Exact rubric ratings across 5 engineering axes",
      "Prioritized 14-day weak-topic remediation plan",
    ],
    aiNote:
      "AI Recommendation: High-leverage practice sprint built to eliminate communication hesitation in live coding rounds.",
    recommendedMentorId: "rohan",
  },
  placement: {
    id: "placement",
    label: "Full Placement",
    durationLabel: "5 Milestones · 4–6 Weeks",
    targetScore: 96,
    deliverables: [
      "End-to-end Resume, DSA, System Design & Behavioral loop",
      "Salary negotiation & offer-benchmark calibration",
      "Weekly Readiness Re-scoring with 48h SLA guarantees",
    ],
    aiNote:
      "AI Recommendation: Combines every readiness axis into a structured weekly sprint with Razorpay escrow accountability.",
    recommendedMentorId: "ananya",
  },
};

const STUDIO_MENTORS = [
  {
    id: "ananya",
    name: "Ananya Deshmukh",
    role: "Staff ML Eng · Flipkart",
    match: 96,
    rateInr: 1299,
    slot: "Today · 19:30 IST",
  },
  {
    id: "rohan",
    name: "Rohan Iyer",
    role: "Principal SWE · Razorpay",
    match: 94,
    rateInr: 999,
    slot: "Today · 21:00 IST",
  },
  {
    id: "kabir",
    name: "Kabir Malhotra",
    role: "SDE-3 · Uber India",
    match: 91,
    rateInr: 499,
    slot: "Tomorrow · 10:30 IST",
  },
];

const IST_SLOTS = [
  "Today · 19:30 IST",
  "Today · 21:00 IST",
  "Tomorrow · 10:30 IST",
];

export function PrepModeAndStudioSection({
  onBookStudioSlot,
}: {
  onBookStudioSlot: (summary: string) => void;
}) {
  const [prepMode, setPrepMode] = React.useState<PrepModeKey>("sprint");
  const mode = PREP_MODES[prepMode];

  const [selectedMentorId, setSelectedMentorId] = React.useState<string>("rohan");
  const [weeklyHours, setWeeklyHours] = React.useState<number>(8);
  const [budgetCapInr, setBudgetCapInr] = React.useState<number>(1500);
  const [targetWeeks, setTargetWeeks] = React.useState<number>(4);
  const [selectedSlot, setSelectedSlot] = React.useState<string>(IST_SLOTS[0]);

  React.useEffect(() => {
    setSelectedMentorId(mode.recommendedMentorId);
  }, [mode.recommendedMentorId]);

  const activeMentor =
    STUDIO_MENTORS.find((m) => m.id === selectedMentorId) || STUDIO_MENTORS[0];

  const projectedReadiness = React.useMemo(() => {
    const base = 62;
    const hoursBoost = Math.min(18, weeklyHours * 1.4);
    const mentorBoost = activeMentor.match * 0.14;
    const timeBoost = Math.min(8, targetWeeks * 1.3);
    const budgetBonus = budgetCapInr >= activeMentor.rateInr ? 4 : 0;
    return Math.min(98, Math.round(base + hoursBoost + mentorBoost * 0.5 + timeBoost + budgetBonus));
  }, [weeklyHours, activeMentor, targetWeeks, budgetCapInr]);

  return (
    <section id="career-studio" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#F9F9FB] border-y border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Part A: Adaptive Prep Mode Switcher */}
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6366F1]">
                Adaptive Prep Engine
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                Pick your prep intensity, calibrate live.
              </h2>
            </div>

            <MotionTabs
              layoutId="prep-mode-tabs"
              value={prepMode}
              onChange={setPrepMode}
              items={[
                { id: "quick", label: "Quick Audit" },
                { id: "deep", label: "Deep Review" },
                { id: "sprint", label: "Mock Sprint" },
                { id: "placement", label: "Full Placement" },
              ]}
            />
          </div>

          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={mode.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4F46E5] bg-[#EEF2FF] px-3 py-1 rounded-full">
                      {mode.durationLabel}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#10B981]">
                      Target Score: <AnimatedNumber value={mode.targetScore} suffix="/100" />
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {mode.deliverables.map((del) => (
                      <div
                        key={del}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3 text-xs text-[#0F172A] flex items-start gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{del}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Frontend.md AI Recommendation Card */}
                <div className="lg:col-span-5 rounded-xl border border-[#8B5CF6]/25 border-l-4 border-l-[#8B5CF6] bg-[#F5F3FF]/70 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#7C3AED]">
                    <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
                    <span>DreamX AI Recommendation</span>
                  </div>
                  <p className="text-xs text-[#0F172A] leading-relaxed">{mode.aiNote}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </MotionCard>
        </div>

        {/* Part B: Built-in 3-Column Interactive Career Studio */}
        <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#6366F1] flex items-center justify-center">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Interactive Career Studio
                </h3>
                <p className="text-xs text-[#475569]">
                  Select a mentor, tune your weekly commitment and INR cap, and lock a live IST slot.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#EEF2FF] border border-[#6366F1]/25 px-4 py-2 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5] block">
                Projected Readiness
              </span>
              <span className="font-mono text-xl font-extrabold text-[#0F172A]">
                <AnimatedNumber value={projectedReadiness} suffix="/100" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Col 1: Clickable Verified Mentors */}
            <div className="lg:col-span-4 space-y-2.5">
              <span className="text-xs font-bold text-[#0F172A] block">
                1. Clickable Accredited Mentors
              </span>
              {STUDIO_MENTORS.map((m) => {
                const selected = m.id === activeMentor.id;
                const withinBudget = budgetCapInr >= m.rateInr;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMentorId(m.id)}
                    className={`tactile w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer space-y-2 ${
                      selected
                        ? "border-[#6366F1] bg-[#EEF2FF]/70 shadow-xs"
                        : "border-[#E2E8F0] bg-[#F9F9FB] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#0F172A]">{m.name}</div>
                        <div className="text-[11px] text-[#475569]">{m.role}</div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#0F172A]">
                        ₹{m.rateInr.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#6366F1]"
                          style={{ width: `${m.match}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-bold text-[#4F46E5]">
                        {m.match}% Match
                      </span>
                      {!withinBudget && (
                        <span className="text-[10px] font-semibold text-[#F59E0B]">Above Cap</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 2: Interactive Sliders */}
            <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-4 space-y-5">
              <span className="text-xs font-bold text-[#0F172A] block">
                2. Tune Prep Parameters
              </span>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="studio-hours" className="font-semibold text-[#475569]">
                    Weekly Prep Hours
                  </label>
                  <span className="font-mono font-bold text-[#0F172A]">{weeklyHours} hrs/wk</span>
                </div>
                <input
                  id="studio-hours"
                  type="range"
                  min={2}
                  max={20}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="w-full accent-[#6366F1] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="studio-budget" className="font-semibold text-[#475569]">
                    Session Budget Cap (INR)
                  </label>
                  <span className="font-mono font-bold text-[#0F172A]">
                    ₹{budgetCapInr.toLocaleString("en-IN")}
                  </span>
                </div>
                <input
                  id="studio-budget"
                  type="range"
                  min={299}
                  max={2999}
                  step={100}
                  value={budgetCapInr}
                  onChange={(e) => setBudgetCapInr(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="studio-weeks" className="font-semibold text-[#475569]">
                    Target Timeline
                  </label>
                  <span className="font-mono font-bold text-[#0F172A]">{targetWeeks} weeks</span>
                </div>
                <input
                  id="studio-weeks"
                  type="range"
                  min={1}
                  max={8}
                  value={targetWeeks}
                  onChange={(e) => setTargetWeeks(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
              </div>
            </div>

            {/* Col 3: Deliverables + Clickable IST Slots */}
            <div className="lg:col-span-4 space-y-4 flex flex-col justify-between">
              <div className="space-y-2.5">
                <span className="text-xs font-bold text-[#0F172A] block">
                  3. Select Instant IST Slot ({activeMentor.name.split(" ")[0]})
                </span>
                <div className="space-y-1.5">
                  {IST_SLOTS.map((slot) => {
                    const isPicked = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`tactile w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                          isPicked
                            ? "border-[#6366F1] bg-[#6366F1] text-white"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#6366F1]/50"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{slot}</span>
                        </span>
                        <Calendar className="w-3.5 h-3.5 opacity-80" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <TactileButton
                variant="primary"
                className="w-full"
                onClick={() =>
                  onBookStudioSlot(
                    `${mode.label} with ${activeMentor.name} · ${selectedSlot} (₹${activeMentor.rateInr.toLocaleString("en-IN")})`
                  )
                }
              >
                <span>Lock {selectedSlot.split("·")[0].trim()} IST Slot</span>
              </TactileButton>
            </div>
          </div>
        </MotionCard>
      </div>
    </section>
  );
}
