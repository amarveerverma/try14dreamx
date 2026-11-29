"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Award,
  ChevronRight,
  Send,
  Zap,
} from "lucide-react";
import { SERVICE_BLUEPRINTS, EvaluatorScoreBreakdown } from "@/lib/assessment/engine";
import type { ServiceCode } from "@/lib/supabase/types";
import { useAuth } from "@/lib/auth-context";

interface ServiceInterviewClientProps {
  serviceCode: ServiceCode;
}

export function ServiceInterviewClient({ serviceCode }: ServiceInterviewClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const blueprint = SERVICE_BLUEPRINTS[serviceCode] || SERVICE_BLUEPRINTS.S01;

  const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState<number>(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [evaluatingStep, setEvaluatingStep] = React.useState<number>(0);
  const [result, setResult] = React.useState<EvaluatorScoreBreakdown | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = React.useState<number>(
    blueprint.durationMinutes * 60
  );

  // Timer countdown
  React.useEffect(() => {
    if (result || isSubmitting) return;
    const interval = setInterval(() => {
      setTimeRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [result, isSubmitting]);

  const currentQ = blueprint.questions[currentQuestionIndex];
  const currentAnswer = answers[currentQ?.id] || "";
  const currentWordCount = currentAnswer.trim().split(/\s+/).filter(Boolean).length;
  const allAnswered = blueprint.questions.every(
    (q) => (answers[q.id] || "").trim().split(/\s+/).filter(Boolean).length >= 10
  );

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  const handleAnswerChange = (val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQ.id]: val,
    }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < blueprint.questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (!allAnswered) {
      setErrorMsg("Please provide substantive answers (at least 10 words) for all scenarios.");
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    setEvaluatingStep(1);

    // Simulated multi-evaluator animation sequence
    setTimeout(() => setEvaluatingStep(2), 900);
    setTimeout(() => setEvaluatingStep(3), 1800);

    const transcripts = blueprint.questions.map((q) => ({
      questionId: q.id,
      responseText: answers[q.id] || "",
    }));

    try {
      const response = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceCode: blueprint.serviceCode,
          transcripts,
          mentorId: user?.id,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to submit assessment");
      }

      setTimeout(() => {
        setIsSubmitting(false);
        setResult(data.evaluation);
      }, 2600);
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMsg(err.message || "Failed to submit assessment");
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pt-8 pb-20 font-sans selection:bg-[#5145cd]/15">
      {/* Top Header Bar */}
      <header className="max-w-5xl mx-auto px-4 sm:px-6 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e7e7eb]">
          <div className="flex items-center gap-3">
            <Link
              href="/mentor/verification"
              className="p-2 rounded-xl border border-[#e7e7eb] bg-white text-[#66666f] hover:text-[#171717] hover:border-[#5145cd]/30 transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#5145cd]/10 text-[#5145cd] font-mono text-xs font-bold">
                  {blueprint.serviceCode}
                </span>
                <span className="text-xs font-bold text-[#66666f] uppercase tracking-wider">
                  AI Service Qualification Interview
                </span>
              </div>
              <h1 className="text-xl font-extrabold text-[#171717] mt-0.5">{blueprint.serviceTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#e7e7eb] text-xs font-mono font-bold text-[#171717] shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#5145cd]" />
              <span>{formatTimer(timeRemainingSeconds)}</span>
            </div>
            <div className="text-xs text-[#66666f] font-semibold">
              Pass Bar: <span className="font-extrabold text-[#16834a]">85+ / 100</span>
            </div>
          </div>
        </div>

        {/* Progress Stepper */}
        {!result && (
          <div className="mt-4 flex items-center justify-between text-xs text-[#66666f]">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#171717]">
                Question {currentQuestionIndex + 1} of {blueprint.questions.length}
              </span>
              <span>•</span>
              <span>{blueprint.targetDomain}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {blueprint.questions.map((q, idx) => {
                const isAnswered = ((answers[q.id] || "").trim().split(/\s+/).filter(Boolean).length >= 10);
                const isCurrent = idx === currentQuestionIndex;
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      isCurrent
                        ? "bg-[#5145cd] text-white shadow-xs"
                        : isAnswered
                        ? "bg-[#16834a]/10 text-[#16834a] border border-[#16834a]/30"
                        : "bg-white text-[#66666f] border border-[#e7e7eb]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6">
        {errorMsg && (
          <div className="mb-6 p-4 rounded-2xl bg-[#dc2626]/10 border border-[#dc2626]/20 text-[#dc2626] text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 1. INTERVIEW ACTIVE QUESTION VIEW */}
        {!result && !isSubmitting && currentQ && (
          <div className="space-y-6">
            {/* Scenario Card */}
            <div className="bg-white border border-[#e7e7eb] rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="px-2.5 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold">
                  Scenario {currentQ.questionNumber}
                </span>
                <span className="text-xs text-[#66666f] font-medium">{currentQ.scenarioTitle}</span>
              </div>

              <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] my-4">
                <div className="text-[11px] font-bold text-[#66666f] uppercase tracking-wider mb-1">
                  Candidate Profile &amp; Situation:
                </div>
                <p className="text-sm text-[#171717] font-medium leading-relaxed italic">
                  &ldquo;{currentQ.candidateContext}&rdquo;
                </p>
              </div>

              <h2 className="text-base sm:text-lg font-bold text-[#171717] mt-4">
                {currentQ.challengePrompt}
              </h2>

              {/* Multi-Evaluator Rubric Hints */}
              <div className="mt-6 pt-5 border-t border-[#e7e7eb] grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#5145cd]/5 border border-[#5145cd]/15">
                  <div className="text-[10px] font-bold text-[#5145cd] uppercase tracking-wider">
                    ⚡ The Challenger (40%)
                  </div>
                  <p className="text-[11px] text-[#66666f] mt-1 leading-normal">
                    {currentQ.rubricHints.challengerCriteria}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#16834a]/5 border border-[#16834a]/15">
                  <div className="text-[10px] font-bold text-[#16834a] uppercase tracking-wider">
                    🎓 Coaching Evaluator (35%)
                  </div>
                  <p className="text-[11px] text-[#66666f] mt-1 leading-normal">
                    {currentQ.rubricHints.coachingCriteria}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#d97706]/5 border border-[#d97706]/15">
                  <div className="text-[10px] font-bold text-[#d97706] uppercase tracking-wider">
                    🎯 Alignment Evaluator (25%)
                  </div>
                  <p className="text-[11px] text-[#66666f] mt-1 leading-normal">
                    {currentQ.rubricHints.alignmentCriteria}
                  </p>
                </div>
              </div>
            </div>

            {/* Answer Input Workspace */}
            <div className="bg-white border border-[#e7e7eb] rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-bold uppercase tracking-wider text-[#171717]">
                  Your Clinical Mentorship Response:
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-mono font-bold ${
                      currentWordCount >= 60
                        ? "text-[#16834a]"
                        : currentWordCount >= 20
                        ? "text-[#d97706]"
                        : "text-[#66666f]"
                    }`}
                  >
                    {currentWordCount} words
                  </span>
                  <span className="text-[#66666f]">• Recommended: 60+ words</span>
                </div>
              </div>

              <textarea
                value={currentAnswer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                rows={9}
                placeholder="Write your direct, actionable guidance to the candidate. Detail the exact rewrites, metrics, architectural questions, or framework steps you would provide during the session..."
                className="w-full p-4 rounded-2xl border border-[#e7e7eb] bg-[#fafafc] text-sm text-[#171717] placeholder:text-[#66666f]/60 focus:outline-none focus:ring-2 focus:ring-[#5145cd]/20 focus:border-[#5145cd] transition-all font-sans leading-relaxed resize-y"
              />

              {/* Navigation Actions */}
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentQuestionIndex === 0}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#e7e7eb] bg-white text-xs font-bold text-[#66666f] hover:text-[#171717] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous Question</span>
                </button>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  {currentQuestionIndex < blueprint.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be] transition-colors shadow-xs"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={!allAnswered}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#16834a] text-white text-xs font-bold hover:bg-[#136e3e] transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit for Tri-Model AI Evaluation</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. LIVE EVALUATION ANIMATION SEQUENCE */}
        {isSubmitting && (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-12 text-center shadow-xs max-w-xl mx-auto my-12">
            <div className="w-14 h-14 rounded-2xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center mx-auto mb-6 animate-pulse">
              <Sparkles className="w-7 h-7" />
            </div>

            <h3 className="text-xl font-extrabold text-[#171717]">
              Tri-Model AI Evaluation in Progress...
            </h3>
            <p className="mt-2 text-xs text-[#66666f]">
              Analyzing your mentorship responses against the {blueprint.serviceTitle} rubrics.
            </p>

            <div className="mt-8 space-y-3 text-left">
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                  evaluatingStep >= 1
                    ? "bg-[#5145cd]/5 border-[#5145cd]/30 text-[#5145cd] font-bold"
                    : "bg-[#fafafc] border-[#e7e7eb] text-[#66666f]"
                }`}
              >
                <span>⚡ The Challenger: Analyzing technical depth &amp; failure modes</span>
                {evaluatingStep >= 2 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16834a]" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                )}
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                  evaluatingStep >= 2
                    ? "bg-[#16834a]/5 border-[#16834a]/30 text-[#16834a] font-bold"
                    : "bg-[#fafafc] border-[#e7e7eb] text-[#66666f]"
                }`}
              >
                <span>🎓 The Coaching Evaluator: Scoring pedagogy &amp; 48h actionable steps</span>
                {evaluatingStep >= 3 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16834a]" />
                ) : evaluatingStep === 2 ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#66666f]" />
                )}
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                  evaluatingStep >= 3
                    ? "bg-[#d97706]/5 border-[#d97706]/30 text-[#d97706] font-bold"
                    : "bg-[#fafafc] border-[#e7e7eb] text-[#66666f]"
                }`}
              >
                <span>🎯 The Alignment Evaluator: Calibrating against Tier-1 hiring bar</span>
                {evaluatingStep >= 3 ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#66666f]" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. EVALUATION RESULT & SCORECARD VIEW */}
        {result && (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-8 sm:p-12 shadow-sm space-y-8 animate-in fade-in duration-300">
            {/* Header Result Badge */}
            <div className="text-center max-w-xl mx-auto">
              <div
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-4 ${
                  result.status === "passed"
                    ? "bg-[#16834a]/10 text-[#16834a] border border-[#16834a]/20"
                    : result.status === "review_required"
                    ? "bg-[#d97706]/10 text-[#d97706] border border-[#d97706]/20"
                    : "bg-[#dc2626]/10 text-[#dc2626] border border-[#dc2626]/20"
                }`}
              >
                {result.status === "passed" ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Auto-Approved for Paid Bookings</span>
                  </>
                ) : result.status === "review_required" ? (
                  <>
                    <Clock className="w-4 h-4" />
                    <span>Routed to Trust &amp; Safety Desk (Review Required)</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4" />
                    <span>Score Below Threshold (Retake Allowed)</span>
                  </>
                )}
              </div>

              {/* Total Score Metric */}
              <div className="text-6xl sm:text-7xl font-extrabold text-[#171717] tracking-tight">
                {result.totalScore}
                <span className="text-2xl text-[#66666f] font-normal"> / 100</span>
              </div>
              <p className="mt-3 text-sm text-[#66666f] leading-relaxed">
                {result.feedback.overallSummary}
              </p>
            </div>

            {/* Individual Evaluator Breakdown Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#e7e7eb]">
              <div className="p-5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#5145cd] uppercase tracking-wider">
                    ⚡ The Challenger
                  </span>
                  <span className="text-sm font-extrabold text-[#171717]">
                    {result.challengerScore} / 5.0
                  </span>
                </div>
                <div className="text-[11px] text-[#66666f] leading-relaxed">
                  {result.feedback.challengerFeedback}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#16834a] uppercase tracking-wider">
                    🎓 Coaching Evaluator
                  </span>
                  <span className="text-sm font-extrabold text-[#171717]">
                    {result.coachingScore} / 5.0
                  </span>
                </div>
                <div className="text-[11px] text-[#66666f] leading-relaxed">
                  {result.feedback.coachingFeedback}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#d97706] uppercase tracking-wider">
                    🎯 Alignment Evaluator
                  </span>
                  <span className="text-sm font-extrabold text-[#171717]">
                    {result.alignmentScore} / 5.0
                  </span>
                </div>
                <div className="text-[11px] text-[#66666f] leading-relaxed">
                  {result.feedback.alignmentFeedback}
                </div>
              </div>
            </div>

            {/* Strengths & Actionable Improvements */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="p-5 rounded-2xl bg-[#16834a]/5 border border-[#16834a]/20">
                <div className="text-xs font-bold text-[#16834a] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Key Strengths Identified</span>
                </div>
                <ul className="space-y-1.5 text-xs text-[#171717]">
                  {result.feedback.strengths.map((str, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-[#16834a] font-bold">•</span>
                      <span>{str}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="text-xs font-bold text-[#66666f] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-[#5145cd]" />
                  <span>Target Calibration Notes</span>
                </div>
                <ul className="space-y-1.5 text-xs text-[#66666f]">
                  {result.feedback.improvements.map((imp, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-[#5145cd] font-bold">•</span>
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Bottom Decision CTAs */}
            <div className="pt-6 border-t border-[#e7e7eb] flex flex-col sm:flex-row items-center justify-between gap-4">
              <Link
                href="/mentor/verification"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-[#e7e7eb] bg-white text-xs font-bold text-[#171717] hover:bg-[#fafafc] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Trust Verification Desk</span>
              </Link>

              {result.status === "passed" ? (
                <Link
                  href="/mentor"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be] transition-colors shadow-sm"
                >
                  <span>Go to Mentor Delivery Console</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setCurrentQuestionIndex(0);
                    setTimeRemainingSeconds(blueprint.durationMinutes * 60);
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs font-bold text-[#5145cd] hover:bg-white transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retake Qualification Assessment</span>
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
