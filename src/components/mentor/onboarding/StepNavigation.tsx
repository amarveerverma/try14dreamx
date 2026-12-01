"use client";

import * as React from "react";
import { CheckCircle2, Lock, Menu, X } from "lucide-react";
import { ONBOARDING_STEPS } from "./types";

interface StepNavigationProps {
  currentStep: number;
  completedSteps: number[];
  highestUnlockedStep: number;
  isSubmitted: boolean;
  onSelectStep: (stepId: number) => void;
  navNotice: string | null;
}

export function StepNavigation({
  currentStep,
  completedSteps,
  highestUnlockedStep,
  isSubmitted,
  onSelectStep,
  navNotice,
}: StepNavigationProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const uniqueCompletedCount = new Set(completedSteps).size;
  const progressPct = Math.min(
    100,
    Math.round((uniqueCompletedCount / ONBOARDING_STEPS.length) * 100)
  );
  const currentMeta =
    ONBOARDING_STEPS.find((s) => s.id === currentStep) || ONBOARDING_STEPS[0];

  const isStepReachable = (id: number) => {
    if (isSubmitted) return true;
    return (
      id <= highestUnlockedStep ||
      completedSteps.includes(id) ||
      id === currentStep
    );
  };

  return (
    <>
      {/* Desktop Structured Vertical Stepper Sidebar */}
      <aside
        className="hidden md:block w-64 lg:w-72 shrink-0"
        aria-label="Onboarding Steps"
      >
        <div className="sticky top-24 rounded-2xl bg-white border border-[#e7e7eb] p-5 shadow-2xs space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-[#6b4c3b]">
                Accreditation Flow
              </span>
              <span className="font-mono font-bold text-[#5145cd]">
                {progressPct}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#f0eded] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#5145cd] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#66666f]">
              {uniqueCompletedCount} of {ONBOARDING_STEPS.length} steps completed
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="10-Step Progress">
            {ONBOARDING_STEPS.map((stepMeta) => {
              const isCurrent = stepMeta.id === currentStep;
              const isDone = completedSteps.includes(stepMeta.id);
              const reachable = isStepReachable(stepMeta.id);

              return (
                <button
                  key={stepMeta.id}
                  type="button"
                  onClick={() => onSelectStep(stepMeta.id)}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-disabled={!reachable}
                  className={`w-full text-left flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all border ${
                    isCurrent
                      ? "bg-[#5145cd]/6 border-[#5145cd] text-[#171717]"
                      : isDone
                      ? "bg-white border-emerald-200/70 text-[#171717] hover:bg-[#fafafc]"
                      : reachable
                      ? "bg-[#fafafc] border-transparent text-[#171717] hover:border-[#e7e7eb]"
                      : "bg-[#fafafc]/60 border-transparent text-[#8b8b95] cursor-not-allowed opacity-70"
                  }`}
                >
                  <div
                    className={`mt-0.5 h-6 w-6 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      isCurrent
                        ? "bg-[#5145cd] text-white"
                        : isDone
                        ? "bg-emerald-50 text-[#16834a] border border-emerald-200"
                        : reachable
                        ? "bg-white text-[#66666f] border border-[#e7e7eb]"
                        : "bg-zinc-100 text-zinc-400"
                    }`}
                  >
                    {isDone && !isCurrent ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : !reachable ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      String(stepMeta.id).padStart(2, "0")
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-bold truncate ${
                        isCurrent ? "text-[#5145cd]" : "text-[#171717]"
                      }`}
                    >
                      {stepMeta.title}
                    </div>
                    <div className="text-[11px] text-[#66666f] truncate">
                      {stepMeta.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {navNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
              {navNotice}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Compact Progress Strip & Step Drawer */}
      <div className="md:hidden mb-5">
        <div className="rounded-2xl bg-white border border-[#e7e7eb] p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b]">
                Step {currentStep} of {ONBOARDING_STEPS.length} • {progressPct}% Complete
              </div>
              <div className="text-sm font-extrabold text-[#171717] truncate">
                {currentMeta.title}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs font-bold text-[#171717]"
            >
              {mobileMenuOpen ? (
                <>
                  <X className="h-3.5 w-3.5" /> Close
                </>
              ) : (
                <>
                  <Menu className="h-3.5 w-3.5" /> Steps
                </>
              )}
            </button>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[#f0eded] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5145cd] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {navNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
              {navNotice}
            </div>
          )}

          {mobileMenuOpen && (
            <div className="pt-2 border-t border-[#e7e7eb] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {ONBOARDING_STEPS.map((s) => {
                const isCurrent = s.id === currentStep;
                const isDone = completedSteps.includes(s.id);
                const reachable = isStepReachable(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelectStep(s.id);
                      if (reachable) setMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      isCurrent
                        ? "border-[#5145cd] bg-[#5145cd] text-white"
                        : isDone
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : reachable
                        ? "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
                        : "border-transparent bg-zinc-50 text-zinc-400"
                    }`}
                  >
                    <span className="truncate">
                      {s.id}. {s.shortLabel}
                    </span>
                    {isDone && !isCurrent && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16834a] shrink-0" />
                    )}
                    {!reachable && <Lock className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
