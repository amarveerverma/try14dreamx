"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Cpu,
  FileSearch,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { AnimatedNumber, MotionCard } from "@/components/ui/motion";

const RESUME_WORDS = [
  "Architected",
  "idempotent",
  "Razorpay",
  "webhook",
  "pipeline,",
  "reducing",
  "checkout",
  "retries",
  "by",
  "64%.",
];

const BENTO_SERVICES = [
  { code: "S01", label: "Resume", price: 499, eta: "48h X-Ray", href: "/services/s01-resume-review" },
  { code: "S04", label: "LinkedIn", price: 299, eta: "Profile Audit", href: "/services/s04-linkedin-review" },
  { code: "S06", label: "Mock DSA", price: 999, eta: "60m Live", href: "/services/s06-technical-mock" },
  { code: "S08", label: "System Design", price: 1299, eta: "60m HLD", href: "/services/s08-system-design" },
];

export function MotionBentoSection() {
  const [highlightIdx, setHighlightIdx] = React.useState(0);
  const [selectedServiceIdx, setSelectedServiceIdx] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setHighlightIdx((i) => (i + 1) % (RESUME_WORDS.length + 2));
    }, 360);
    return () => window.clearInterval(timer);
  }, []);

  const activeService = BENTO_SERVICES[selectedServiceIdx];

  return (
    <section id="what-dreamx-does" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#FCFCFD]">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#8B5CF6]">
            What DreamX Does
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
            Built like engineering infrastructure, not a generic directory.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Card 1: 14-Dim Smart Match with Scanner Sweep Line */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F46E5]">
                <Cpu className="w-4 h-4 text-[#6366F1]" />
                14-Dim Smart Match
              </span>
              <span className="font-mono text-[10px] font-bold text-[#10B981] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                Active Scan
              </span>
            </div>

            <div className="relative rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5 space-y-2 overflow-hidden">
              <motion.div
                aria-hidden="true"
                animate={{ y: [0, 88, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#6366F1] to-transparent shadow-[0_0_12px_rgba(99,102,241,0.75)]"
              />
              {["Domain Pedigree Match", "Interview Rubric Fit", "Same-Day IST Window"].map(
                (metric, i) => (
                  <div key={metric} className="flex items-center justify-between text-xs">
                    <span className="text-[#475569]">{metric}</span>
                    <span className="font-mono font-bold text-[#0F172A]">{95 - i * 2}%</span>
                  </div>
                )
              )}
            </div>
            <p className="text-xs text-[#475569]">
              Uber-style wave dispatch notifies matched mentors immediately for fast same-day claims.
            </p>
          </MotionCard>

          {/* Card 2: Word-by-word Animated Resume X-Ray Highlighter */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                <FileSearch className="w-4 h-4 text-[#8B5CF6]" />
                Resume X-Ray
              </span>
              <span className="font-mono text-[10px] font-bold text-[#7C3AED] bg-[#F5F3FF] px-2 py-0.5 rounded-full">
                Live Highlight
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5 text-xs leading-relaxed flex flex-wrap gap-1">
              {RESUME_WORDS.map((word, idx) => {
                const lit = idx <= highlightIdx;
                const isKeyMetric = word === "64%." || word === "idempotent" || word === "Razorpay";
                return (
                  <span
                    key={`${word}-${idx}`}
                    className={`rounded px-1 py-0.5 transition-colors duration-200 ${
                      lit
                        ? isKeyMetric
                          ? "bg-[#E6E4FE] text-[#4F46E5] font-bold"
                          : "bg-emerald-100/80 text-[#0F172A] font-medium"
                        : "text-[#475569]"
                    }`}
                  >
                    {word}
                  </span>
                );
              })}
            </div>
            <p className="text-xs text-[#475569]">
              Mentors annotate ATS signal density, metric framing, and project proof line by line.
            </p>
          </MotionCard>

          {/* Card 3: 8-Dim Career Score (88/100) */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Award className="w-4 h-4 text-[#6366F1]" />
                8-Dim Career Score
              </span>
              <span className="font-mono text-lg font-extrabold text-[#6366F1]">
                <AnimatedNumber value={88} suffix="/100" />
              </span>
            </div>

            <div className="space-y-2">
              {[
                { label: "DSA & Problem Solving", pct: 91, color: "bg-[#6366F1]" },
                { label: "System Architecture", pct: 84, color: "bg-[#8B5CF6]" },
                { label: "ATS Resume Clarity", pct: 89, color: "bg-[#10B981]" },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-[#475569]">
                    <span>{bar.label}</span>
                    <span className="font-mono font-bold text-[#0F172A]">{bar.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${bar.color}`}
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#475569]">
              Every completed session recalculates your readiness axes with concrete action items.
            </p>
          </MotionCard>

          {/* Card 4: 10-Step Verified Mentor Accreditation */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                10-Step Accreditation
              </span>
              <span className="font-mono text-[10px] font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                Zero Unvetted Hosts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                "Corporate Work OTP",
                "Service AI Rubric",
                "Pedigree Timeline",
                "48h SLA Sign-Off",
              ].map((badge) => (
                <div
                  key={badge}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] px-2.5 py-2 font-semibold text-[#0F172A]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  <span className="truncate">{badge}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#475569]">
              Mentors pass domain qualification interviews per service before going live publicly.
            </p>
          </MotionCard>

          {/* Card 5: Interactive Service Switcher */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A]">
                Interactive Service Switcher
              </span>
              <span className="font-mono text-xs font-extrabold text-[#6366F1]">
                ₹{activeService.price.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {BENTO_SERVICES.map((svc, idx) => {
                const selected = idx === selectedServiceIdx;
                return (
                  <button
                    key={svc.code}
                    type="button"
                    onClick={() => setSelectedServiceIdx(idx)}
                    className={`tactile rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold cursor-pointer ${
                      selected
                        ? "border-[#6366F1] bg-[#EEF2FF] text-[#4F46E5]"
                        : "border-[#E2E8F0] bg-[#F9F9FB] text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    <div>{svc.label}</div>
                    <div className="font-mono font-bold text-[#0F172A]">
                      ₹{svc.price.toLocaleString("en-IN")}
                    </div>
                  </button>
                );
              })}
            </div>

            <Link
              href={activeService.href}
              className="tactile inline-flex items-center gap-1.5 text-xs font-bold text-[#6366F1] hover:text-[#4F46E5]"
            >
              <span>Inspect {activeService.label} ({activeService.eta})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </MotionCard>

          {/* Card 6: Razorpay Route Escrow + IST Meet */}
          <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Lock className="w-4 h-4 text-[#6366F1]" />
                Razorpay Escrow + IST Meet
              </span>
              <span className="font-mono text-[10px] font-bold text-[#4F46E5] bg-[#EEF2FF] px-2 py-0.5 rounded-full">
                80/20 Split
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Free Cancel &amp; Reschedule</span>
                <span className="font-mono font-bold text-[#10B981]">Up to 1h Prior</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Live Refund Tracker</span>
                <span className="font-mono font-bold text-[#0F172A]">rfd_... Status Bar</span>
              </div>
            </div>
            <p className="text-xs text-[#475569]">
              Funds stay in Razorpay Route escrow until your IST session and deliverable complete.
            </p>
          </MotionCard>
        </div>
      </div>
    </section>
  );
}
