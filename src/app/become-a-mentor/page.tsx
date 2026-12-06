"use client";

import * as React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Clock,
  Award,
  DollarSign,
  Briefcase,
  FileText,
  Calendar,
  Lock,
  ArrowRight,
  ChevronRight,
  HelpCircle,
  Building,
  Target,
  Zap,
} from "lucide-react";

import {
  MVP_SERVICES_LIST,
  calculateApprovedCommercialSplit,
  MENTOR_PAYOUT_PERCENT,
  PLATFORM_COMMISSION_PERCENT,
  MENTOR_PAYOUT_RATE,
  MIN_MENTOR_YOE,
  AI_QUALIFICATION_THRESHOLDS,
  ADVANCEMENT_REQUIREMENTS,
} from "@/config";

interface ServiceItem {
  code: string;
  title: string;
  category: string;
  duration: number;
  priceInr: number;
  mentorTakeInr: number;
  deliverable: string;
}

const SERVICES_CATALOG: ServiceItem[] = MVP_SERVICES_LIST.map((svc) => {
  const split = calculateApprovedCommercialSplit(svc.listPricePaise);
  return {
    code: svc.code,
    title: svc.title,
    category: svc.category,
    duration: svc.durationMinutes,
    priceInr: Math.round(split.listPricePaise / 100),
    mentorTakeInr: Math.round(split.mentorNetPaise / 100),
    deliverable: svc.deliverable,
  };
});

const FAQS = [
  {
    q: "What is the minimum eligibility criteria to mentor on DreamX?",
    a: `We maintain a strict ${MIN_MENTOR_YOE}+ Years of Experience (YoE) bar for all technical and leadership tracks. You must verify your pedigree either via a verified corporate work email (e.g. @google.com, @microsoft.com, @uber.com) or by submitting recent alumni documentary proof (masked Form 16, employee ID, or offer/relieving letter).`,
  },
  {
    q: "How does the AI Service Qualification Interview work?",
    a: `DreamX uses service-specific AI qualification to ensure high deliverable standards. For each MVP service you select, you complete a scenario-based assessment evaluated across three criteria: Technical Depth (40%), Coaching Clarity (35%), and Bar Alignment (25%). Scoring ${AI_QUALIFICATION_THRESHOLDS.autoApproveScore}+ auto-approves that service; ${AI_QUALIFICATION_THRESHOLDS.humanReviewMinScore}–${AI_QUALIFICATION_THRESHOLDS.autoApproveScore - 1} routes to Trust Desk review; under ${AI_QUALIFICATION_THRESHOLDS.humanReviewMinScore} unlocks a ${AI_QUALIFICATION_THRESHOLDS.retakeCooldownDays}-day retake.`,
  },
  {
    q: "Why are initial session prices fixed by the platform?",
    a: `Platform-managed baseline pricing eliminates predatory rate inflation, ensures accessible pricing for job seekers, and guarantees high booking conversion for new mentors. Once you complete ${ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions} verified sessions with a >=${ADVANCEMENT_REQUIREMENTS.requiredMinAvgRating} rating across ${ADVANCEMENT_REQUIREMENTS.requiredMinReviewsCount}+ reviews, you unlock the Mentor Advancement Program to request custom pricing and propose bespoke services.`,
  },
  {
    q: "How and when do I receive mentor payouts?",
    a: `All candidate payments are held in escrow before session start. Once a session is completed and your 48-hour deliverable report is approved by the candidate or auto-closed by SLA, your ${MENTOR_PAYOUT_PERCENT}% net earnings (based strictly on the approved list price — DreamX absorbs Pro/Elite/Bundle candidate discounts) become eligible for payout twice weekly via UPI VPA or Bank IMPS/NEFT.`,
  },
  {
    q: "How much time do I need to commit each week?",
    a: "Mentoring on DreamX is 100% on your own schedule. Most active mentors commit 3 to 6 hours per week on weekday evenings or weekends. You can set recurring availability slots, add calendar exceptions, and pause Smart Match dispatch at any time.",
  },
  {
    q: "What if a student misses a scheduled session or requests a refund?",
    a: "If a student fails to attend without prior notice inside the cancellation window, your mentor payout is protected under our Fair Attendance Policy. All candidate payments are escrowed prior to booking.",
  },
];

export default function BecomeAMentorPage() {
  const [weeklyHours, setWeeklyHours] = React.useState<number>(5);
  const [selectedCategory, setSelectedCategory] = React.useState<string>("All");

  // Dynamic earnings estimation anchored to 80% net payout of the 10 canonical services
  const avgEarningsPerSession = Math.round(
    SERVICES_CATALOG.reduce((sum, item) => sum + item.mentorTakeInr, 0) / SERVICES_CATALOG.length
  );
  const sessionsPerWeek = Math.round(weeklyHours * 1.1);
  const monthlyEarnings = sessionsPerWeek * 4 * avgEarningsPerSession;
  const yearlyEarnings = monthlyEarnings * 12;

  const categories = ["All", "Resume & Profile", "Interview Prep", "Career Strategy"];

  const filteredServices =
    selectedCategory === "All"
      ? SERVICES_CATALOG
      : SERVICES_CATALOG.filter((s) => s.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pt-20 pb-24 font-sans selection:bg-[#5145cd]/15">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#e7e7eb] bg-white py-16 sm:py-24">
        {/* Decorative Grid Background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#e7e7eb20_1px,transparent_1px),linear-gradient(to_bottom,#e7e7eb20_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            {/* Accreditation Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#5145cd]/8 border border-[#5145cd]/20 text-[#5145cd] text-xs font-bold tracking-wide uppercase mb-6 shadow-xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>DreamX Mentor Operating System • Strict 5+ YoE Bar</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#171717] leading-[1.12]">
              Turn your professional experience into someone&apos;s{" "}
              <span className="text-[#5145cd] underline decoration-[#5145cd]/30 underline-offset-4">
                next career opportunity.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-6 text-lg sm:text-xl text-[#66666f] leading-relaxed max-w-2xl mx-auto">
              Mentor ambitious engineers through structured sessions, 48-hour clinical teardowns, and high-impact interview preparation. Earn transparently with guaranteed nodal escrow payouts.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/signup?role=mentor"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#5145cd] text-white font-bold text-sm hover:bg-[#4336be] transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <span>Start Mentor Onboarding</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/mentor/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-[#171717] font-bold text-sm hover:bg-white hover:border-[#5145cd]/40 transition-colors shadow-xs"
              >
                <span>Mentor Sign In</span>
                <ChevronRight className="w-4 h-4 text-[#66666f]" />
              </Link>
            </div>

            {/* Trust Markers */}
            <div className="mt-12 pt-8 border-t border-[#e7e7eb] grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
              <div className="p-3 bg-[#fafafc] rounded-xl border border-[#e7e7eb]">
                <div className="text-xs font-semibold text-[#66666f] uppercase tracking-wider">Experience Bar</div>
                <div className="text-base font-extrabold text-[#171717] mt-0.5">Strict 5+ YoE Bar</div>
                <div className="text-[11px] text-[#66666f] mt-0.5">L5 / Staff+ Tier-1 talent</div>
              </div>
              <div className="p-3 bg-[#fafafc] rounded-xl border border-[#e7e7eb]">
                <div className="text-xs font-semibold text-[#66666f] uppercase tracking-wider">Escrow Share</div>
                <div className="text-base font-extrabold text-[#16834a] mt-0.5">{MENTOR_PAYOUT_PERCENT}% Net Payout</div>
                <div className="text-[11px] text-[#66666f] mt-0.5">Automated UPI / NEFT rails</div>
              </div>
              <div className="p-3 bg-[#fafafc] rounded-xl border border-[#e7e7eb]">
                <div className="text-xs font-semibold text-[#66666f] uppercase tracking-wider">Service Scope</div>
                <div className="text-base font-extrabold text-[#5145cd] mt-0.5">{SERVICES_CATALOG.length} Core MVP Services</div>
                <div className="text-[11px] text-[#66666f] mt-0.5">Custom tracks via Advancement</div>
              </div>
              <div className="p-3 bg-[#fafafc] rounded-xl border border-[#e7e7eb]">
                <div className="text-xs font-semibold text-[#66666f] uppercase tracking-wider">Deliverable SLA</div>
                <div className="text-base font-extrabold text-[#171717] mt-0.5">48-Hour Reports</div>
                <div className="text-[11px] text-[#66666f] mt-0.5">Clinical rubric scorecards</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. WHAT YOU GET (THE 8 PILLARS) */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#5145cd] mb-2">
            Why Top Engineers Choose DreamX
          </h2>
          <p className="text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
            A purpose-built operating system for professional mentorship.
          </p>
          <p className="mt-3 text-base text-[#66666f]">
            Forget vague calendly links and awkward pricing conversations. DreamX gives you the tools, structure, and institutional backing of a professional consulting practice.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center mb-4">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Transparent Earnings</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Earn {MENTOR_PAYOUT_PERCENT}% net of every booking&apos;s approved list price. Payouts are locked in escrow before sessions start and released directly to your UPI/Bank.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#16834a]/10 text-[#16834a] flex items-center justify-center mb-4">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Flexible Scheduling</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Define your recurring slots, sync with Google Calendar, and pause Smart Match dispatch with 1 click when work gets busy.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Verified Mentor Profile</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Receive a public verified dossier at <code className="text-[#5145cd] text-[11px]">/mentors/[id]</code> with corporate domain badges and audited track record.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#f59e0b]/10 text-[#d97706] flex items-center justify-center mb-4">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Structured Marketplace</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Offer tightly scoped services (S01 to S10) with rigid timelines and clear student deliverables. Never deal with vague, endless consultations.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center mb-4">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Session Console</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Conduct sessions via our built-in Delivery Console with integrated student context, target company tier, and attendance verification.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#16834a]/10 text-[#16834a] flex items-center justify-center mb-4">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Report Workspace</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Generate structured, institutional scorecards with 48-hour deliverable SLAs. Build high trust with candidate-backed reviews.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Zero Chargeback Risk</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Candidate no-shows are 100% covered. Escrow holds your payout safely until service completion, safeguarding your valuable time.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#e7e7eb] shadow-xs hover:border-[#5145cd]/40 hover:shadow-sm transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#9333ea]/10 text-[#9333ea] flex items-center justify-center mb-4">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">Advancement Privileges</h3>
            <p className="mt-2 text-xs text-[#66666f] leading-relaxed">
              Complete 25 verified sessions with a ≥4.5 rating to unlock custom pricing autonomy and propose your own proprietary mentorship services.
            </p>
          </div>
        </div>
      </section>

      {/* 3. DYNAMIC EARNINGS CALCULATOR */}
      <section className="py-16 bg-white border-y border-[#e7e7eb]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#fafafc] border border-[#e7e7eb] rounded-3xl p-8 sm:p-12 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16834a]/10 text-[#16834a] text-xs font-bold uppercase tracking-wider mb-4">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Interactive Yield Estimator</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
                  Calculate Your Monthly Mentorship Yield
                </h3>
                <p className="mt-2 text-sm text-[#66666f]">
                  Adjust your weekly availability to see your projected earnings at an {MENTOR_PAYOUT_PERCENT}% net escrow payout rate across core MVP sessions.
                </p>

                <div className="mt-8">
                  <div className="flex justify-between items-center text-sm font-bold text-[#171717] mb-2">
                    <span>Weekly Availability:</span>
                    <span className="text-[#5145cd] font-extrabold text-base">{weeklyHours} Hours / Week</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    step={1}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full h-2 bg-[#e7e7eb] rounded-lg appearance-none cursor-pointer accent-[#5145cd]"
                  />
                  <div className="flex justify-between text-[11px] text-[#66666f] font-mono mt-1.5">
                    <span>2 hrs (Light)</span>
                    <span>5 hrs (Standard)</span>
                    <span>10 hrs (Pro)</span>
                    <span>15 hrs (Intense)</span>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-4 text-xs text-[#66666f]">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16834a]" />
                    <span>~{sessionsPerWeek} sessions / week</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16834a]" />
                    <span>Direct RBI Escrow</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16834a]" />
                    <span>Zero Ad Overhead</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#e7e7eb] rounded-2xl p-6 text-center shadow-xs">
                <div className="text-xs font-bold text-[#66666f] uppercase tracking-wider">
                  Estimated Monthly Earnings
                </div>
                <div className="text-4xl sm:text-5xl font-extrabold text-[#171717] tracking-tight mt-2 text-[#5145cd]">
                  ₹{monthlyEarnings.toLocaleString("en-IN")}
                </div>
                <div className="text-xs text-[#66666f] mt-1 font-mono">
                  ~₹{yearlyEarnings.toLocaleString("en-IN")} annualized yield
                </div>

                <div className="mt-6 pt-5 border-t border-[#e7e7eb] space-y-2 text-left text-xs">
                  <div className="flex justify-between text-[#66666f]">
                    <span>Gross Value Generated:</span>
                    <span className="font-semibold text-[#171717]">
                      ₹{Math.round(monthlyEarnings / MENTOR_PAYOUT_RATE).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#66666f]">
                    <span>Platform Ops &amp; Escrow:</span>
                    <span className="font-semibold text-[#66666f]">{PLATFORM_COMMISSION_PERCENT}% flat</span>
                  </div>
                  <div className="flex justify-between text-[#16834a] font-bold pt-1 border-t border-dashed border-[#e7e7eb]">
                    <span>Your Net Take-Home:</span>
                    <span>₹{monthlyEarnings.toLocaleString("en-IN")} ({MENTOR_PAYOUT_PERCENT}%)</span>
                  </div>
                </div>

                <Link
                  href="/signup?role=mentor"
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#5145cd] text-white font-bold text-xs hover:bg-[#4336be] transition-colors shadow-sm"
                >
                  <span>Apply for Mentor Accreditation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. THE 5-STEP JOURNEY (HOW IT WORKS) */}
      <section id="how-it-works" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#5145cd] mb-2">
            The Journey to Accreditation
          </h2>
          <p className="text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
            How to become an accredited DreamX mentor.
          </p>
          <p className="mt-3 text-base text-[#66666f]">
            From initial signup to first escrow payout in 5 transparent, structured steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
          {/* Step 1 */}
          <div className="bg-white p-5 rounded-2xl border border-[#e7e7eb] flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-full bg-[#5145cd] text-white flex items-center justify-center font-bold text-xs mb-3 shadow-xs">
                1
              </div>
              <h3 className="text-sm font-bold text-[#171717]">Apply &amp; Verify</h3>
              <p className="mt-1.5 text-xs text-[#66666f] leading-relaxed">
                Provide basic professional details. Verify via corporate work email OTP or upload alumni document.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e7e7eb] text-[11px] font-semibold text-[#5145cd]">
              Dual-Track Verification
            </div>
          </div>

          {/* Step 2 */}
          <div className="bg-white p-5 rounded-2xl border border-[#e7e7eb] flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-full bg-[#5145cd] text-white flex items-center justify-center font-bold text-xs mb-3 shadow-xs">
                2
              </div>
              <h3 className="text-sm font-bold text-[#171717]">Select Scope</h3>
              <p className="mt-1.5 text-xs text-[#66666f] leading-relaxed">
                Choose the services (S01 to S10) you are passionate about delivering from our catalog.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e7e7eb] text-[11px] font-semibold text-[#5145cd]">
              Rigid 48h Deliverables
            </div>
          </div>

          {/* Step 3 */}
          <div className="bg-white p-5 rounded-2xl border border-[#e7e7eb] flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-full bg-[#5145cd] text-white flex items-center justify-center font-bold text-xs mb-3 shadow-xs">
                3
              </div>
              <h3 className="text-sm font-bold text-[#171717]">AI Qualification</h3>
              <p className="mt-1.5 text-xs text-[#66666f] leading-relaxed">
                Complete a 15-minute simulated scenario interview. 3 AI evaluators score your feedback in real time.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e7e7eb] text-[11px] font-semibold text-[#16834a]">
              Auto-Approve at 85+
            </div>
          </div>

          {/* Step 4 */}
          <div className="bg-white p-5 rounded-2xl border border-[#e7e7eb] flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-full bg-[#5145cd] text-white flex items-center justify-center font-bold text-xs mb-3 shadow-xs">
                4
              </div>
              <h3 className="text-sm font-bold text-[#171717]">Host &amp; Deliver</h3>
              <p className="mt-1.5 text-xs text-[#66666f] leading-relaxed">
                Receive Smart Match dispatches and direct bookings. Conduct the session and submit the 48-hour report.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e7e7eb] text-[11px] font-semibold text-[#5145cd]">
              Built-In Delivery Console
            </div>
          </div>

          {/* Step 5 */}
          <div className="bg-white p-5 rounded-2xl border border-[#e7e7eb] flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-full bg-[#16834a] text-white flex items-center justify-center font-bold text-xs mb-3 shadow-xs">
                5
              </div>
              <h3 className="text-sm font-bold text-[#171717]">Nodal Payout</h3>
              <p className="mt-1.5 text-xs text-[#66666f] leading-relaxed">
                Candidate approves or 48h SLA auto-closes deliverable. Payout settles directly into your UPI or Bank.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e7e7eb] text-[11px] font-semibold text-[#16834a]">
              Guaranteed RBI Escrow
            </div>
          </div>
        </div>
      </section>

      {/* 5. STRUCTURED SERVICES CATALOG (S01 to S10) */}
      <section id="services" className="py-20 bg-white border-y border-[#e7e7eb]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#5145cd] mb-1.5">
                Standardized Marketplace Catalog
              </h2>
              <p className="text-3xl font-extrabold text-[#171717] tracking-tight">
                Pre-approved services with fixed baseline pricing.
              </p>
              <p className="text-sm text-[#66666f] mt-1">
                Every canonical service comes with strict scope boundaries, predefined deliverables, and guaranteed {MENTOR_PAYOUT_PERCENT}% net payouts.
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-[#fafafc] border border-[#e7e7eb] rounded-xl self-start md:self-auto overflow-x-auto max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-white text-[#5145cd] shadow-xs border border-[#e7e7eb]"
                      : "text-[#66666f] hover:text-[#171717]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((service) => (
              <div
                key={service.code}
                className="bg-[#fafafc] border border-[#e7e7eb] rounded-2xl p-5 hover:border-[#5145cd]/40 hover:bg-white transition-all shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#5145cd]/10 text-[#5145cd] font-mono text-[11px] font-bold">
                      {service.code}
                    </span>
                    <span className="text-[11px] font-semibold text-[#66666f] bg-white px-2 py-0.5 rounded-md border border-[#e7e7eb]">
                      {service.duration} mins
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#171717]">{service.title}</h3>
                  <p className="mt-2 text-xs text-[#66666f] leading-relaxed">{service.deliverable}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#e7e7eb] flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-[#66666f]">Student Price: ₹{service.priceInr}</div>
                    <div className="text-sm font-extrabold text-[#16834a]">
                      Your Payout: ₹{service.mentorTakeInr}
                    </div>
                  </div>
                  <Link
                    href={`/signup?role=mentor`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#5145cd] hover:underline"
                  >
                    <span>Qualify</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 p-4 bg-[#5145cd]/5 rounded-2xl border border-[#5145cd]/20 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#5145cd] shrink-0" />
              <div className="text-xs text-[#171717]">
                <strong className="font-bold">Want custom pricing or specialized services?</strong> You can apply to set your own pricing (e.g. ₹1,499 - ₹2,999) after completing 25 verified sessions through the Mentor Advancement Program.
              </div>
            </div>
            <Link
              href="#advancement"
              className="text-xs font-bold text-[#5145cd] hover:underline whitespace-nowrap"
            >
              Learn about Advancement →
            </Link>
          </div>
        </div>
      </section>

      {/* 6. DUAL-TRACK VERIFICATION & AI QUALIFICATION */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {/* Dual-Track Verification */}
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-8 shadow-xs flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold uppercase tracking-wider mb-4">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Dual-Track Pedigree Model</span>
              </div>
              <h3 className="text-2xl font-extrabold text-[#171717] tracking-tight">
                Two verified pathways to prove your engineering credentials.
              </h3>
              <p className="mt-2 text-sm text-[#66666f] leading-relaxed">
                We believe in frictionless, privacy-first accreditation. You do not need to share unmasked sensitive identity documents to start mentoring.
              </p>

              <div className="mt-6 space-y-4">
                <div className="p-4 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#16834a] text-white flex items-center justify-center font-bold text-xs">
                      A
                    </span>
                    <h4 className="text-sm font-bold text-[#171717]">Track 1: Active Corporate Work Email (Instant)</h4>
                  </div>
                  <p className="mt-1.5 text-xs text-[#66666f] pl-8">
                    Enter your active corporate email (e.g. <code>you@google.com</code> or <code>you@uber.com</code>) and verify with a 6-digit one-time code. Recognized corporate domains fast-track verification; new domains are reviewed by our Trust Desk.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#5145cd] text-white flex items-center justify-center font-bold text-xs">
                      B
                    </span>
                    <h4 className="text-sm font-bold text-[#171717]">Track 2: Alumni Documentary Proof (Manual Review)</h4>
                  </div>
                  <p className="mt-1.5 text-xs text-[#66666f] pl-8">
                    Between jobs or prefer personal confidentiality? Upload your recent corporate ID card, masked Form 16, or appointment letter. Our Trust &amp; Safety desk validates within 24 hours under DPDP Act 2023 compliance.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#e7e7eb] flex items-center gap-2 text-xs text-[#66666f]">
              <Lock className="w-4 h-4 text-[#16834a]" />
              <span>Zero-knowledge storage: ephemeral verification sandboxes with automatic document purging.</span>
            </div>
          </div>

          {/* AI Service Qualification Engine */}
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-8 shadow-xs flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16834a]/10 text-[#16834a] text-xs font-bold uppercase tracking-wider mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Deterministic AI Qualification</span>
              </div>
              <h3 className="text-2xl font-extrabold text-[#171717] tracking-tight">
                Tri-model AI evaluation for service qualification.
              </h3>
              <p className="mt-2 text-sm text-[#66666f] leading-relaxed">
                Rather than arbitrary interviews, our multi-agent qualification engine assesses your feedback against real candidate scenarios.
              </p>

              <div className="mt-6 space-y-3.5">
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="w-8 h-8 rounded-lg bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center font-bold text-xs shrink-0">
                    01
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#171717]">The Challenger Evaluator (Weight: 40%)</h5>
                    <p className="text-[11px] text-[#66666f] mt-0.5">
                      Probes the depth, specificity, and technical rigor of your feedback. Ensures recommendations avoid superficial platitudes.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="w-8 h-8 rounded-lg bg-[#16834a]/10 text-[#16834a] flex items-center justify-center font-bold text-xs shrink-0">
                    02
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#171717]">The Coaching Evaluator (Weight: 35%)</h5>
                    <p className="text-[11px] text-[#66666f] mt-0.5">
                      Measures pedagogical tone, constructive framing, and actionable guidance that candidates can execute within 48 hours.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="w-8 h-8 rounded-lg bg-[#d97706]/10 text-[#d97706] flex items-center justify-center font-bold text-xs shrink-0">
                    03
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#171717]">The Alignment Evaluator (Weight: 25%)</h5>
                    <p className="text-[11px] text-[#66666f] mt-0.5">
                      Verifies strict alignment with target company hiring bars (FAANG L4/L5, High-Growth Unicorns, Tier-1 Startups).
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#e7e7eb] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#16834a]">85 - 100: Auto-Approved</span>
              <span className="text-[#66666f]">70 - 84: Desk Review</span>
              <span className="text-[#dc2626]">&lt;70: 7-Day Retake</span>
            </div>
          </div>
        </div>
      </section>

      {/* 7. MENTOR ADVANCEMENT PROGRAM */}
      <section id="advancement" className="py-20 bg-white border-t border-[#e7e7eb]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9333ea]/10 text-[#9333ea] text-xs font-bold uppercase tracking-wider mb-3">
              <Award className="w-3.5 h-3.5" />
              <span>Earned Autonomy</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
              The DreamX Mentor Advancement Program
            </h2>
            <p className="mt-3 text-base text-[#66666f]">
              We believe in rewarding excellence. Once you establish a proven track record on the platform, you graduate from standard pricing into full custom pricing and bespoke service proposals.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            {/* Stage 1 vs Stage 2 Comparison */}
            <div className="p-6 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#e7e7eb]">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#66666f]">Level 1</span>
                  <h4 className="text-base font-extrabold text-[#171717]">Accredited Mentor</h4>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold">
                  Day 1
                </span>
              </div>
              <ul className="space-y-2.5 text-xs text-[#66666f]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16834a] shrink-0" />
                  <span>Platform-managed baseline pricing (₹499 - ₹1,499)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16834a] shrink-0" />
                  <span>Access to core MVP catalog services</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16834a] shrink-0" />
                  <span>Smart Match Wave 1 &amp; Wave 2 dispatch queue</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16834a] shrink-0" />
                  <span>{MENTOR_PAYOUT_PERCENT}% Net Payout with automated escrow disbursements</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-[#5145cd]/5 border-2 border-[#5145cd]/30 space-y-4 relative shadow-sm">
              <div className="absolute -top-3 right-6 px-3 py-0.5 rounded-full bg-[#5145cd] text-white text-[10px] font-extrabold tracking-wider uppercase">
                Earned Milestone
              </div>
              <div className="flex items-center justify-between pb-3 border-b border-[#5145cd]/20">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5145cd]">Level 2</span>
                  <h4 className="text-base font-extrabold text-[#171717]">Advanced Mentor</h4>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#16834a]/10 text-[#16834a] text-xs font-bold">
                  25 Sessions + 4.5★
                </span>
              </div>
              <ul className="space-y-2.5 text-xs text-[#171717]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5145cd] shrink-0" />
                  <span><strong>Custom Pricing Autonomy:</strong> Set your own rates up to ₹2,999+</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5145cd] shrink-0" />
                  <span><strong>Proprietary Services:</strong> Propose bespoke teardowns &amp; packages</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5145cd] shrink-0" />
                  <span><strong>Priority Dispatch:</strong> Exclusive 15-minute lead in Smart Match</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5145cd] shrink-0" />
                  <span><strong>Featured Badge:</strong> &quot;Advanced Bar Raiser&quot; on public directory</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Qualification Gate Callout */}
          <div className="mt-8 p-5 bg-[#fafafc] border border-[#e7e7eb] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Target className="w-5 h-5 text-[#5145cd] shrink-0" />
              <div className="text-xs text-[#66666f]">
                <strong>The 25-Session Milestone Bar:</strong> Maintain a 4.5+ average rating across at least 10 student reviews with 100% 48-hour deliverable SLA compliance to submit an advancement application.
              </div>
            </div>
            <Link
              href="/signup?role=mentor"
              className="text-xs font-bold text-white bg-[#5145cd] px-4 py-2 rounded-lg hover:bg-[#4336be] transition-colors whitespace-nowrap"
            >
              Start Towards Level 2
            </Link>
          </div>
        </div>
      </section>

      {/* 8. FAQS */}
      <section className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold uppercase tracking-wider mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Transparency &amp; Governance</span>
          </div>
          <h2 className="text-3xl font-extrabold text-[#171717] tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-[#66666f]">
            Everything you need to know about the accreditation process, payout rails, and mentor responsibilities.
          </p>
        </div>

        <div className="space-y-4">
          {FAQS.map((faq, i) => (
            <div key={i} className="bg-white border border-[#e7e7eb] rounded-2xl p-6 shadow-2xs">
              <h3 className="text-base font-bold text-[#171717] flex items-start gap-2.5">
                <span className="text-[#5145cd] font-mono text-sm">Q{i + 1}.</span>
                <span>{faq.q}</span>
              </h3>
              <p className="mt-2.5 text-xs text-[#66666f] leading-relaxed pl-6">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 9. BOTTOM CTA BANNER */}
      <section className="py-16 bg-[#5145cd] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to shape the next generation of tech leaders?
          </h2>
          <p className="mt-3 text-base text-white/80 max-w-2xl mx-auto">
            Join hundreds of Tier-1 engineers from Google, Microsoft, Amazon, Uber, and top startups mentoring on their own terms.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup?role=mentor"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-white text-[#5145cd] font-bold text-sm hover:bg-[#fafafc] transition-all shadow-md hover:-translate-y-0.5"
            >
              <span>Start Mentor Onboarding</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/mentor/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#5145cd] border border-white/30 text-white font-bold text-sm hover:bg-white/10 transition-colors"
            >
              <span>Already a Mentor? Sign In</span>
            </Link>
          </div>

          <div className="mt-8 flex items-center justify-center gap-6 text-xs text-white/70">
            <span>✓ 5-Minute Setup</span>
            <span>✓ Zero Upfront Fees</span>
            <span>✓ {MENTOR_PAYOUT_PERCENT}% Escrow Yield</span>
            <span>✓ 100% Calendar Autonomy</span>
          </div>
        </div>
      </section>
    </div>
  );
}
