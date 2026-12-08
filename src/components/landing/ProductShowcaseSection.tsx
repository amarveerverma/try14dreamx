"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Loader2,
  Radar,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { MotionCard, TactileButton } from "@/components/ui/motion";

type SidebarTab = "match" | "xray" | "bookings";

const STEPS = [
  {
    num: "01",
    tab: "match" as SidebarTab,
    title: "Diagnose Your Real Bottlenecks",
    desc: "Input your target role and let DreamX isolate exactly which of the 8 career dimensions need high-ROI attention.",
  },
  {
    num: "02",
    tab: "xray" as SidebarTab,
    title: "Match With Vetted Practitioners",
    desc: "Compare 10-step accredited engineers & panelists with transparent INR pricing and live same-day IST availability.",
  },
  {
    num: "03",
    tab: "bookings" as SidebarTab,
    title: "Lock Session & Track 48h Report",
    desc: "Complete Razorpay checkout, join via server-verified Google Meet, and receive your structured rubric action plan in 48h.",
  },
];

export function ProductShowcaseSection() {
  const [activeTab, setActiveTab] = React.useState<SidebarTab>("match");
  const [goalText, setGoalText] = React.useState(
    "Preparing for Razorpay Backend SDE-2 loops in 4 weeks"
  );
  const [matchState, setMatchState] = React.useState<"idle" | "scanning" | "done">("done");

  const runMatchSequence = () => {
    if (matchState === "scanning") return;
    setActiveTab("match");
    setMatchState("scanning");
    window.setTimeout(() => {
      setMatchState("done");
    }, 1150);
  };

  return (
    <section id="how-it-works" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#F9F9FB] border-y border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6366F1]">
            How DreamX Works
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
            Goal-first matching, inside one clean workspace.
          </h2>
          <p className="text-sm text-[#475569]">
            Click through the live browser preview or step cards below to see how an idea becomes an accredited IST session.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Synchronized 01 / 02 / 03 Step Cards */}
          <div className="lg:col-span-5 space-y-3">
            {STEPS.map((st) => {
              const active = activeTab === st.tab;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => setActiveTab(st.tab)}
                  className={`tactile w-full text-left rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                    active
                      ? "bg-white border-[#6366F1] shadow-[0_10px_25px_-5px_rgba(99,102,241,0.14)]"
                      : "bg-white/60 border-[#E2E8F0] hover:bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg shrink-0 ${
                        active
                          ? "bg-[#6366F1] text-white"
                          : "bg-[#EEF2FF] text-[#4F46E5]"
                      }`}
                    >
                      {st.num}
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#0F172A]">{st.title}</h3>
                      <p className="text-xs text-[#475569] leading-relaxed">{st.desc}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Browser-Framed Preview */}
          <MotionCard
            disableSpotlight
            className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_20px_50px_-15px_rgba(15,23,42,0.14)] overflow-hidden"
          >
            {/* Browser Chrome */}
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F9F9FB] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="px-3 py-1 rounded-lg bg-white border border-[#E2E8F0] font-mono text-[11px] text-[#475569] truncate">
                app.dreamx.in/dashboard?mode={activeTab}
              </div>
              <span className="font-mono text-[10px] font-bold text-[#10B981] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                IST Live
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 min-h-[340px]">
              {/* Clickable Mini Sidebar */}
              <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-r border-[#E2E8F0] bg-[#F9F9FB] p-3 space-y-1.5">
                {[
                  { id: "match" as SidebarTab, label: "AI Smart Match", icon: <Radar className="w-3.5 h-3.5" /> },
                  { id: "xray" as SidebarTab, label: "Resume X-Ray", icon: <FileSearch className="w-3.5 h-3.5" /> },
                  { id: "bookings" as SidebarTab, label: "IST Bookings", icon: <UserCheck className="w-3.5 h-3.5" /> },
                ].map((item) => {
                  const selected = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`tactile w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        selected
                          ? "bg-[#6366F1] text-white shadow-xs"
                          : "text-[#475569] hover:bg-white hover:text-[#0F172A]"
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Workspace Body */}
              <div className="sm:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-4">
                <AnimatePresence mode="wait">
                  {activeTab === "match" && (
                    <motion.div
                      key="pane-match"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4"
                    >
                      <div className="space-y-2">
                        <label
                          htmlFor="showcase-goal-input"
                          className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]"
                        >
                          Enter Your Target Role or Blockers
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            id="showcase-goal-input"
                            type="text"
                            value={goalText}
                            onChange={(e) => setGoalText(e.target.value)}
                            className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#FCFCFD] px-3 py-2 text-xs text-[#0F172A] focus:border-[#6366F1] focus:outline-none"
                          />
                          <TactileButton size="sm" onClick={runMatchSequence}>
                            {matchState === "scanning" ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>{matchState === "scanning" ? "Matching..." : "Run AI Match"}</span>
                          </TactileButton>
                        </div>
                      </div>

                      {matchState === "scanning" ? (
                        <div className="rounded-xl border border-[#6366F1]/25 bg-[#EEF2FF] p-4 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#4F46E5]">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Scoring 14 AI dimensions &amp; checking live IST calendars...</span>
                          </div>
                          <div className="h-2 rounded-full shimmer-surface" />
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {[
                            { name: "Rohan Iyer · Razorpay Staff", fit: "97% Match", rate: "₹1,299", slot: "Today · 20:00 IST" },
                            { name: "Meera Nair · Atlassian SDE-3", fit: "94% Match", rate: "₹999", slot: "Today · 21:30 IST" },
                          ].map((m) => (
                            <div
                              key={m.name}
                              className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3 flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-bold text-[#0F172A]">{m.name}</div>
                                <div className="text-[11px] text-[#475569]">
                                  <span className="font-mono font-semibold text-[#10B981]">{m.fit}</span> · {m.slot}
                                </div>
                              </div>
                              <Link
                                href="/mentors"
                                className="tactile rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[11px] font-bold text-[#4F46E5] hover:border-[#6366F1]"
                              >
                                {m.rate}
                              </Link>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === "xray" && (
                    <motion.div
                      key="pane-xray"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3 text-xs"
                    >
                      <div className="font-bold text-[#0F172A]">Live ATS Line Diagnostic (S01)</div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-rose-900">
                        <span className="font-mono text-[10px] font-bold uppercase block text-rose-600 mb-1">
                          Before (Weak Signal)
                        </span>
                        &ldquo;Worked on backend APIs and improved database queries.&rdquo;
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-emerald-950">
                        <span className="font-mono text-[10px] font-bold uppercase block text-emerald-700 mb-1">
                          After Mentor Rewrite (X-Y-Z Impact)
                        </span>
                        &ldquo;Re-indexed PostgreSQL checkout ledger queries, cutting p99 API latency from 420ms to 68ms across 14k daily INR transactions.&rdquo;
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "bookings" && (
                    <motion.div
                      key="pane-bookings"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3 text-xs"
                    >
                      <div className="font-bold text-[#0F172A]">Confirmed IST Session &amp; 48h Report</div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#4F46E5]">DX-BK-82F41C</span>
                          <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
                            Escrow Active · ₹499
                          </span>
                        </div>
                        <p className="text-[#475569]">
                          Google Meet link unlocked · Free 1-hour prior cancel or 1-time reschedule enabled.
                        </p>
                        <div className="inline-flex items-center gap-1.5 font-semibold text-[#10B981]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>48h Deliverable Rubric Attached</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#475569]">
                  <span>Synced to Asia/Kolkata (IST)</span>
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-1 font-bold text-[#6366F1] hover:text-[#4F46E5]"
                  >
                    Try full workspace <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          </MotionCard>
        </div>
      </div>
    </section>
  );
}
