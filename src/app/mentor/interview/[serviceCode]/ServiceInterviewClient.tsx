"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Send,
  Mic,
  MicOff,
  Loader2,
  MessageSquare,
  Scale,
  Lock,
} from "lucide-react";
import {
  SERVICE_BLUEPRINTS,
  type EvaluatorScoreBreakdown,
} from "@/lib/assessment/engine";
import { AI_QUALIFICATION_THRESHOLDS } from "@/config/qualification";
import type { ServiceCode } from "@/lib/supabase/types";

interface ServiceInterviewClientProps {
  serviceCode: ServiceCode;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ServiceInterviewClient({
  serviceCode,
}: ServiceInterviewClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get("returnTo") || "";
  const returnToHref =
    rawReturnTo.startsWith("/mentor") ? rawReturnTo : "/mentor?tab=services";
  const isFromOnboarding = returnToHref.startsWith("/mentor/onboarding");
  const blueprint = SERVICE_BLUEPRINTS[serviceCode] || SERVICE_BLUEPRINTS.S01;

  const [loadingHistory, setLoadingHistory] = React.useState(true);
  const [consentAccepted, setConsentAccepted] = React.useState(false);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [followUpQuestions, setFollowUpQuestions] = React.useState<
    Record<string, string>
  >({});
  const [followUpAnswers, setFollowUpAnswers] = React.useState<
    Record<string, string>
  >({});
  const [probingFollowUp, setProbingFollowUp] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<EvaluatorScoreBreakdown | null>(
    null
  );
  const [assessmentId, setAssessmentId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [canManualFallback, setCanManualFallback] = React.useState(false);

  const [cooldownUntil, setCooldownUntil] = React.useState<string | null>(null);
  const [alreadyPassed, setAlreadyPassed] = React.useState(false);

  // Appeal form state
  const [appealOpen, setAppealOpen] = React.useState(false);
  const [appealReason, setAppealReason] = React.useState("");
  const [appealSubmitting, setAppealSubmitting] = React.useState(false);
  const [appealSuccess, setAppealSuccess] = React.useState<string | null>(null);

  // Optional Browser Speech Recognition
  const [speechSupported, setSpeechSupported] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);

  React.useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  React.useEffect(() => {
    let active = true;
    async function loadExisting() {
      try {
        const res = await fetch(
          `/api/mentor/assessment?serviceCode=${encodeURIComponent(serviceCode)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;

        const approval = (data.approvals || []).find(
          (a: { service_code: string; status: string }) =>
            a.service_code === serviceCode && a.status === "approved"
        );
        if (approval) setAlreadyPassed(true);

        if (data.cooldownActive && data.nextEligibleRetakeAt) {
          setCooldownUntil(data.nextEligibleRetakeAt);
          const latest = (data.assessments || [])[0];
          if (latest?.id) setAssessmentId(latest.id);
        }
      } catch {
        // ignore cleanly
      } finally {
        if (active) setLoadingHistory(false);
      }
    }
    loadExisting();
    return () => {
      active = false;
    };
  }, [serviceCode]);

  const currentQ = blueprint.questions[currentIdx];
  const currentAnswer = answers[currentQ.id] || "";
  const currentWordCount = currentAnswer.trim().split(/\s+/).filter(Boolean).length;
  const allAnswered = blueprint.questions.every(
    (q) => (answers[q.id] || "").trim().split(/\s+/).filter(Boolean).length >= 12
  );

  const toggleSpeechInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) return;

    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-IN";
    rec.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript + " ";
      }
      if (transcript.trim()) {
        setAnswers((prev) => ({
          ...prev,
          [currentQ.id]: `${prev[currentQ.id] || ""} ${transcript.trim()}`.trim(),
        }));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleRequestFollowUp = async () => {
    if (currentWordCount < 10) {
      setErrorMsg("Write at least 10 words before requesting a follow-up probe.");
      return;
    }
    setErrorMsg(null);
    setProbingFollowUp(true);
    try {
      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "follow_up",
          serviceCode,
          questionId: currentQ.id,
          responseText: currentAnswer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not generate follow-up.");
      }
      setFollowUpQuestions((prev) => ({
        ...prev,
        [currentQ.id]: data.followUpQuestion,
      }));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Follow-up generation failed."
      );
    } finally {
      setProbingFollowUp(false);
    }
  };

  const submitEvaluation = async (allowManualReviewFallback = false) => {
    if (!allAnswered) {
      setErrorMsg(
        "Provide substantive responses (at least 12 words) to all scenarios before submitting."
      );
      return;
    }
    setErrorMsg(null);
    setCanManualFallback(false);
    setIsSubmitting(true);

    try {
      const transcripts = blueprint.questions.map((q) => ({
        questionId: q.id,
        responseText: answers[q.id] || "",
        followUpQuestion: followUpQuestions[q.id] || null,
        followUpAnswerText: followUpAnswers[q.id] || "",
      }));

      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          serviceCode,
          transcripts,
          allowManualReviewFallback,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data?.canSubmitForManualReview) {
          setCanManualFallback(true);
        }
        throw new Error(data?.error || "Assessment evaluation failed.");
      }

      setResult(data.evaluation);
      if (data.record?.assessment_id) {
        setAssessmentId(data.record.assessment_id);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to submit assessment."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAppeal = async () => {
    if (!assessmentId || appealReason.trim().length < 15) {
      setErrorMsg("Describe why this assessment warrants a manual re-review (min 15 chars).");
      return;
    }
    setAppealSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "appeal",
          serviceCode,
          assessmentId,
          reason: appealReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to file appeal.");
      setAppealSuccess(
        "Appeal logged with Trust Desk. An operations reviewer will inspect your transcript."
      );
      setAppealOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to file appeal.");
    } finally {
      setAppealSubmitting(false);
    }
  };

  if (loadingHistory) {
    return (
      <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-6 text-[#171717]">
        <Loader2 className="w-8 h-8 animate-spin text-[#5145cd] mb-3" />
        <span className="text-xs font-mono text-[#66666f]">
          Loading {serviceCode} Qualification Interview...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pb-20">
      <header className="bg-white border-b border-[#e7e7eb]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={returnToHref}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#66666f] hover:text-[#171717]"
            >
              <ArrowLeft className="w-4 h-4" />{" "}
              {isFromOnboarding ? "Back to Onboarding (Step 7)" : "Mentor Console"}
            </Link>
            <span className="text-[#e7e7eb]">|</span>
            <span className="px-2 py-0.5 rounded bg-[#5145cd]/10 text-[#5145cd] font-mono text-xs font-bold">
              {serviceCode}
            </span>
            <span className="font-extrabold text-sm truncate">
              {blueprint.serviceTitle}
            </span>
          </div>
          <span className="text-xs font-semibold text-[#66666f] inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {blueprint.durationMinutes} min target
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {alreadyPassed && !result && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#16834a] shrink-0" />
              <span>
                You have already passed AI qualification for <strong>{serviceCode}</strong>.
              </span>
            </div>
            <Link
              href={returnToHref}
              className="px-3 py-1.5 rounded-lg bg-[#16834a] text-white font-bold"
            >
              {isFromOnboarding ? "Return to Onboarding" : "Return to My Services"}
            </Link>
          </div>
        )}

        {cooldownUntil && !result ? (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-8 text-center space-y-4 shadow-2xs">
            <Clock className="w-10 h-10 text-amber-600 mx-auto" />
            <h1 className="text-xl font-extrabold">7-Day Retake Cooldown Active</h1>
            <p className="text-xs text-[#66666f] max-w-lg mx-auto">
              Your previous {serviceCode} attempt did not meet the {AI_QUALIFICATION_THRESHOLDS.humanReviewMinScore}% threshold. Retakes unlock automatically on{" "}
              <strong>{new Date(cooldownUntil).toLocaleString("en-IN")}</strong>.
            </p>
            {appealSuccess ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {appealSuccess}
              </div>
            ) : (
              <div className="space-y-3 max-w-md mx-auto">
                <textarea
                  rows={3}
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder="Optional: explain why your response should be manually re-evaluated..."
                  className="w-full p-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                />
                <button
                  type="button"
                  disabled={appealSubmitting}
                  onClick={handleSubmitAppeal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  {appealSubmitting ? "Submitting..." : "Submit Qualification Appeal"}
                </button>
              </div>
            )}
          </div>
        ) : result ? (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 sm:p-8 shadow-2xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#e7e7eb]">
              <div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    result.status === "passed"
                      ? "bg-emerald-50 text-[#16834a]"
                      : result.status === "review_required"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {result.status === "passed"
                    ? "Auto-Approved"
                    : result.status === "review_required"
                    ? "Routed to Human Trust Desk"
                    : "Did Not Qualify (7-Day Cooldown)"}
                </span>
                <h1 className="text-2xl font-extrabold mt-2">
                  Overall Qualification Score: {result.totalScore}%
                </h1>
                <p className="text-xs text-[#66666f] mt-1">
                  {result.feedback.overallSummary}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-[#66666f]">Critical Gates</div>
                <div
                  className={`text-sm font-extrabold ${
                    result.criticalGatesPassed ? "text-[#16834a]" : "text-red-600"
                  }`}
                >
                  {result.criticalGatesPassed ? "All Passed" : "Flagged"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="text-[11px] font-bold text-[#66666f] uppercase">
                  Challenger (40%)
                </div>
                <div className="text-2xl font-extrabold text-[#5145cd] mt-1">
                  {result.challengerScore} / 5
                </div>
                <p className="text-xs text-[#66666f] mt-1">
                  {result.feedback.challengerFeedback}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="text-[11px] font-bold text-[#66666f] uppercase">
                  Coaching Clarity (35%)
                </div>
                <div className="text-2xl font-extrabold text-[#16834a] mt-1">
                  {result.coachingScore} / 5
                </div>
                <p className="text-xs text-[#66666f] mt-1">
                  {result.feedback.coachingFeedback}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="text-[11px] font-bold text-[#66666f] uppercase">
                  Bar Alignment (25%)
                </div>
                <div className="text-2xl font-extrabold text-[#171717] mt-1">
                  {result.alignmentScore} / 5
                </div>
                <p className="text-xs text-[#66666f] mt-1">
                  {result.feedback.alignmentFeedback}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-1.5">
                <div className="font-bold text-[#16834a]">Strengths Identified</div>
                {(result.feedback.strengths || []).map((s, i) => (
                  <p key={i}>• {s}</p>
                ))}
              </div>
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-1.5">
                <div className="font-bold text-amber-800">Actionable Improvements</div>
                {(result.feedback.improvements || []).map((imp, i) => (
                  <p key={i}>• {imp}</p>
                ))}
              </div>
            </div>

            {result.status !== "passed" && assessmentId && !appealSuccess && (
              <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    Disagree with this evaluation?
                  </span>
                  <button
                    type="button"
                    onClick={() => setAppealOpen((v) => !v)}
                    className="text-xs font-bold text-[#5145cd] hover:underline cursor-pointer"
                  >
                    {appealOpen ? "Hide Appeal Form" : "File Qualification Appeal"}
                  </button>
                </div>
                {appealOpen && (
                  <div className="space-y-2.5">
                    <textarea
                      rows={3}
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      placeholder="Provide specific context on why your answer satisfies the rubric..."
                      className="w-full p-3 rounded-xl bg-white border border-[#e7e7eb] text-xs"
                    />
                    <button
                      type="button"
                      disabled={appealSubmitting}
                      onClick={handleSubmitAppeal}
                      className="px-4 py-2 rounded-xl bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
                    >
                      {appealSubmitting ? "Submitting..." : "Submit Appeal"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {appealSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {appealSuccess}
              </div>
            )}

            <div className="pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => router.push(returnToHref)}
                className="px-6 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
              >
                {isFromOnboarding
                  ? "Return to Onboarding (Step 7)"
                  : "Return to Mentor Services"}
              </button>
            </div>
          </div>
        ) : !consentAccepted ? (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 sm:p-9 shadow-2xs space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Qualification Disclosure &amp; Rubric</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {blueprint.serviceTitle} Qualification
            </h1>
            <p className="text-xs text-[#66666f] leading-relaxed">
              You will answer {blueprint.questions.length} realistic candidate scenarios designed specifically for{" "}
              <strong>{serviceCode}</strong>. Transcripts are stored securely in your DreamX mentor record, evaluated server-side by the DreamX Evaluation Engine across Technical Rigor (40%), Coaching Clarity (35%), and Hiring-Bar Alignment (25%), and audited by Trust Desk reviewers if needed.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="font-bold text-[#16834a]">85% – 100%</div>
                <div className="text-[#66666f] mt-0.5">Auto-approved immediately</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="font-bold text-amber-700">70% – 84%</div>
                <div className="text-[#66666f] mt-0.5">Routed to Trust Desk review</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                <div className="font-bold text-red-700">&lt; 70% or Gate Fail</div>
                <div className="text-[#66666f] mt-0.5">7-day retake cooldown</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#66666f]">
              <Lock className="w-3.5 h-3.5 text-[#16834a]" />
              <span>Transcripts are strictly isolated per account and never exposed publicly.</span>
            </div>
            <button
              type="button"
              onClick={() => setConsentAccepted(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
            >
              <span>I Understand — Begin Qualification Scenarios</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {canManualFallback && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => submitEvaluation(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#5145cd] text-white font-bold cursor-pointer"
                  >
                    Submit Transcript Directly for Manual Trust Desk Review
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5145cd] uppercase tracking-wider">
                Scenario {currentQ.questionNumber} of {blueprint.questions.length}
              </span>
              <div className="flex gap-1.5">
                {blueprint.questions.map((q, i) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(i)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer ${
                      i === currentIdx
                        ? "bg-[#5145cd] text-white"
                        : (answers[q.id] || "").trim().length > 20
                        ? "bg-emerald-50 text-[#16834a] border border-emerald-200"
                        : "bg-[#fafafc] border border-[#e7e7eb] text-[#66666f]"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] space-y-2">
              <h2 className="text-base font-extrabold">{currentQ.scenarioTitle}</h2>
              <p className="text-xs text-[#66666f] leading-relaxed">
                <strong>Candidate Context:</strong> {currentQ.candidateContext}
              </p>
              <p className="text-xs font-semibold text-[#171717] pt-1">
                {currentQ.challengePrompt}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold">
                  Your Mentoring Feedback &amp; Coaching Plan ({currentWordCount} words)
                </label>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleSpeechInput}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      listening
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-[#fafafc] border border-[#e7e7eb] text-[#171717]"
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" /> Stop Dictation
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" /> Voice Input
                      </>
                    )}
                  </button>
                )}
              </div>
              <textarea
                rows={6}
                value={currentAnswer}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQ.id]: e.target.value,
                  }))
                }
                placeholder="Write how you would diagnose the candidate's issue, coach them empathetically, and give actionable 48-hour next steps..."
                className="w-full p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] text-sm leading-relaxed focus:outline-none focus:border-[#5145cd]"
              />
            </div>

            {/* Optional Socratic Follow-up */}
            <div className="space-y-2">
              {!followUpQuestions[currentQ.id] ? (
                <button
                  type="button"
                  disabled={probingFollowUp || currentWordCount < 10}
                  onClick={handleRequestFollowUp}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5145cd] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {probingFollowUp ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MessageSquare className="w-3.5 h-3.5" />
                  )}
                  Optional: Request AI Follow-Up Probe before moving on
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-[#5145cd]/5 border border-[#5145cd]/20 space-y-2.5">
                  <div className="text-xs font-bold text-[#5145cd]">
                    AI Follow-Up Probe: {followUpQuestions[currentQ.id]}
                  </div>
                  <textarea
                    rows={3}
                    value={followUpAnswers[currentQ.id] || ""}
                    onChange={(e) =>
                      setFollowUpAnswers((prev) => ({
                        ...prev,
                        [currentQ.id]: e.target.value,
                      }))
                    }
                    placeholder="Answer the follow-up probe concisely..."
                    className="w-full p-3 rounded-xl bg-white border border-[#e7e7eb] text-xs"
                  />
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#e7e7eb] flex items-center justify-between">
              <button
                type="button"
                disabled={currentIdx === 0 || isSubmitting}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 rounded-xl border border-[#e7e7eb] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>

              {currentIdx < blueprint.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) =>
                      Math.min(blueprint.questions.length - 1, i + 1)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
                >
                  Next Scenario <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!allAnswered || isSubmitting}
                  onClick={() => submitEvaluation(false)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#16834a] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Evaluating...
                    </>
                  ) : (
                    <>
                      Submit All Scenarios <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
