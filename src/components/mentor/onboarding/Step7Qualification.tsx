"use client";

import * as React from "react";
import Link from "next/link";
import { SERVICE_BLUEPRINTS } from "@/lib/assessment/engine";
import { AI_QUALIFICATION_THRESHOLDS, CANONICAL_SERVICES } from "@/config";
import type { ServiceCode } from "@/lib/supabase/types";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Play,
  Scale,
  Send,
  Sparkles,
} from "lucide-react";
import type {
  AssessmentAppealRecord,
  OnboardingDraftFormState,
  ServiceApprovalRecord,
  ServiceAssessmentRecord,
} from "./types";

interface Step7QualificationProps {
  state: OnboardingDraftFormState;
  assessments: ServiceAssessmentRecord[];
  appeals: AssessmentAppealRecord[];
  approvals: ServiceApprovalRecord[];
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
  onRefreshAssessments: () => Promise<void>;
  onJumpToServices: () => void;
}

export function Step7Qualification({
  state,
  assessments,
  appeals,
  approvals,
  onChange,
  onRefreshAssessments,
  onJumpToServices,
}: Step7QualificationProps) {
  const [activeService, setActiveService] = React.useState<ServiceCode | null>(
    null
  );
  const [nowMs, setNowMs] = React.useState(0);
  React.useEffect(() => {
    setNowMs(Date.now());
  }, []);
  const [scenarioIdx, setScenarioIdx] = React.useState(0);
  const [probingFollowUp, setProbingFollowUp] = React.useState(false);
  const [submittingEval, setSubmittingEval] = React.useState(false);
  const [evalError, setEvalError] = React.useState<string | null>(null);
  const [canManualFallback, setCanManualFallback] = React.useState(false);

  // Appeal state
  const [appealTargetId, setAppealTargetId] = React.useState<string | null>(
    null
  );
  const [appealService, setAppealService] = React.useState<ServiceCode | null>(
    null
  );
  const [appealReason, setAppealReason] = React.useState("");
  const [appealBusy, setAppealBusy] = React.useState(false);
  const [appealMessage, setAppealMessage] = React.useState<string | null>(null);

  const selectedCodes = state.selectedServices;

  const updateServiceProgress = (
    code: ServiceCode,
    patch: {
      currentIdx?: number;
      consentAccepted?: boolean;
      answers?: Record<string, string>;
      followUpQuestions?: Record<string, string>;
      followUpAnswers?: Record<string, string>;
    }
  ) => {
    const prevAll = state.inProgressAssessments || {};
    const prevSvc = prevAll[code] || {};
    onChange({
      inProgressAssessments: {
        ...prevAll,
        [code]: {
          ...prevSvc,
          ...patch,
        },
      },
    });
  };

  const activeBlueprint = activeService
    ? SERVICE_BLUEPRINTS[activeService]
    : null;
  const activeProgress = activeService
    ? state.inProgressAssessments?.[activeService] || {}
    : {};
  const activeQuestion = activeBlueprint
    ? activeBlueprint.questions[scenarioIdx]
    : null;
  const currentAnswer =
    activeQuestion && activeProgress.answers
      ? activeProgress.answers[activeQuestion.id] || ""
      : "";
  const currentWords = currentAnswer.trim().split(/\s+/).filter(Boolean).length;
  const allScenariosReady = activeBlueprint
    ? activeBlueprint.questions.every(
        (q) =>
          (activeProgress.answers?.[q.id] || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean).length >= 12
      )
    : false;

  const handleRequestFollowUp = async () => {
    if (!activeService || !activeQuestion || currentWords < 10) {
      setEvalError("Write at least 10 words before requesting an AI follow-up probe.");
      return;
    }
    setEvalError(null);
    setProbingFollowUp(true);
    try {
      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "follow_up",
          serviceCode: activeService,
          questionId: activeQuestion.id,
          responseText: currentAnswer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not generate follow-up.");
      }
      updateServiceProgress(activeService, {
        followUpQuestions: {
          ...(activeProgress.followUpQuestions || {}),
          [activeQuestion.id]: data.followUpQuestion,
        },
      });
    } catch (err: unknown) {
      setEvalError(
        err instanceof Error ? err.message : "Follow-up request failed."
      );
    } finally {
      setProbingFollowUp(false);
    }
  };

  const handleSubmitInlineAssessment = async (
    allowManualReviewFallback = false
  ) => {
    if (!activeService || !activeBlueprint || !allScenariosReady) {
      setEvalError(
        `Answer all ${activeBlueprint?.questions.length ?? 1} scenario(s) with at least 12 substantive words each before submitting.`
      );
      return;
    }
    setEvalError(null);
    setCanManualFallback(false);
    setSubmittingEval(true);
    try {
      const transcripts = activeBlueprint.questions.map((q) => ({
        questionId: q.id,
        responseText: activeProgress.answers?.[q.id] || "",
        followUpQuestion: activeProgress.followUpQuestions?.[q.id] || null,
        followUpAnswerText: activeProgress.followUpAnswers?.[q.id] || "",
      }));

      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          serviceCode: activeService,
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

      // Clear local draft progress for that service and reload live assessment from DB
      const nextMap = { ...(state.inProgressAssessments || {}) };
      delete nextMap[activeService];
      onChange({ inProgressAssessments: nextMap });
      setActiveService(null);
      setScenarioIdx(0);
      await onRefreshAssessments();
    } catch (err: unknown) {
      setEvalError(
        err instanceof Error ? err.message : "Failed to submit assessment."
      );
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleSubmitAppeal = async () => {
    if (!appealTargetId || !appealService || appealReason.trim().length < 15) {
      return;
    }
    setAppealBusy(true);
    setAppealMessage(null);
    try {
      const res = await fetch("/api/mentor/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "appeal",
          serviceCode: appealService,
          assessmentId: appealTargetId,
          reason: appealReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Appeal submission failed.");
      }
      setAppealMessage("Appeal logged with Trust & Qualification Desk.");
      setAppealTargetId(null);
      setAppealReason("");
      await onRefreshAssessments();
    } catch (err: unknown) {
      setEvalError(
        err instanceof Error ? err.message : "Could not submit appeal."
      );
    } finally {
      setAppealBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#e7e7eb]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
          Step 7 of 10 • Competency Gate
        </span>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
          AI Service Qualification
        </h2>
        <p className="text-xs sm:text-sm text-[#66666f] mt-1">
          Each selected service is evaluated server-side by the DreamX Evaluation Engine across Technical Rigor (40%), Coaching Clarity (35%), and Hiring-Bar Alignment (25%). Scores &ge;
          {AI_QUALIFICATION_THRESHOLDS.autoApproveScore}% auto-approve; 70–84% route to Trust Desk human review; &lt;70% trigger a{" "}
          {AI_QUALIFICATION_THRESHOLDS.retakeCooldownDays}-day retake cooldown.
        </p>
      </div>

      {appealMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {appealMessage}
        </div>
      )}

      {selectedCodes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e7e7eb] bg-[#fafafc] p-8 text-center space-y-3">
          <Sparkles className="h-7 w-7 text-zinc-400 mx-auto" />
          <p className="text-xs font-bold text-[#171717]">
            No MVP services selected yet
          </p>
          <p className="text-[11px] text-[#66666f]">
            Select at least one service in Step 5 to unlock its AI qualification scenarios.
          </p>
          <button
            type="button"
            onClick={onJumpToServices}
            className="rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white"
          >
            Go to Step 5: Select Services
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {selectedCodes.map((code) => {
            const svc = CANONICAL_SERVICES[code];
            const blueprint = SERVICE_BLUEPRINTS[code];
            const approval = approvals.find((a) => a.service_code === code);
            const latestAssess = assessments.find(
              (a) => a.service_code === code
            );
            const latestAppeal = appeals.find((ap) => ap.service_code === code);
            const savedAnswers =
              state.inProgressAssessments?.[code]?.answers || {};
            const answeredCount = blueprint.questions.filter(
              (q) =>
                (savedAnswers[q.id] || "").trim().split(/\s+/).filter(Boolean)
                  .length > 0
            ).length;

            const isPassed =
              approval?.status === "approved" ||
              latestAssess?.status === "passed" ||
              latestAssess?.status === "approved";
            const isCooldownActive =
              nowMs > 0 &&
              latestAssess?.status === "failed" &&
              Boolean(latestAssess.next_eligible_retake_at) &&
              new Date(latestAssess.next_eligible_retake_at!).getTime() >
                nowMs;
            const isActiveInline = activeService === code;

            return (
              <div
                key={code}
                className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#171717] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {code}
                      </span>
                      <span className="text-xs font-semibold text-[#66666f]">
                        {blueprint.questions.length} Scenarios •{" "}
                        {blueprint.durationMinutes} min target
                      </span>
                      {latestAssess && (
                        <span className="text-[11px] font-mono text-[#66666f]">
                          Attempt #{latestAssess.attempt_number}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-[#171717] mt-1.5">
                      {svc?.mvpDisplayTitle || blueprint.serviceTitle}
                    </h3>
                  </div>

                  {/* Real Qualification Status */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isPassed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#16834a]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Passed{" "}
                        {latestAssess?.total_score !== null &&
                        latestAssess?.total_score !== undefined
                          ? `(${latestAssess.total_score}%)`
                          : ""}
                      </span>
                    ) : latestAssess?.status === "human_review" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                        <Clock className="h-3.5 w-3.5" />
                        Human Review ({latestAssess.total_score ?? 0}%)
                      </span>
                    ) : latestAppeal?.status === "pending" ||
                      latestAssess?.status === "appealed" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#5145cd]">
                        Appeal Under Review
                      </span>
                    ) : isCooldownActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                        Cooldown Until{" "}
                        {new Date(
                          latestAssess!.next_eligible_retake_at!
                        ).toLocaleDateString("en-IN")}
                      </span>
                    ) : answeredCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#5145cd]">
                        In Progress ({answeredCount}/{blueprint.questions.length})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#e7e7eb] bg-[#fafafc] px-3 py-1 text-xs font-bold text-[#66666f]">
                        Not Attempted
                      </span>
                    )}
                  </div>
                </div>

                {/* Actual Saved Score Breakdown & Feedback */}
                {latestAssess && latestAssess.total_score !== null && (
                  <div className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <div>
                        <span className="text-[#66666f]">Weighted Score</span>
                        <div className="text-base font-extrabold text-[#171717]">
                          {latestAssess.total_score}%
                        </div>
                      </div>
                      <div>
                        <span className="text-[#66666f]">Challenger (40%)</span>
                        <div className="font-bold text-[#5145cd]">
                          {latestAssess.challenger_score ?? 0} / 5
                        </div>
                      </div>
                      <div>
                        <span className="text-[#66666f]">Coaching (35%)</span>
                        <div className="font-bold text-[#16834a]">
                          {latestAssess.coaching_score ?? 0} / 5
                        </div>
                      </div>
                      <div>
                        <span className="text-[#66666f]">Alignment (25%)</span>
                        <div className="font-bold text-[#171717]">
                          {latestAssess.alignment_score ?? 0} / 5
                        </div>
                      </div>
                    </div>

                    {latestAssess.evaluator_feedback?.overallSummary && (
                      <p className="text-[#474554]">
                        {latestAssess.evaluator_feedback.overallSummary}
                      </p>
                    )}

                    {Array.isArray(latestAssess.evaluator_feedback?.improvements) &&
                      latestAssess.evaluator_feedback.improvements.length > 0 && (
                        <div className="rounded-lg bg-white border border-[#e7e7eb] p-3 space-y-1">
                          <div className="font-bold text-[#6b4c3b]">
                            Improvement Guidance:
                          </div>
                          {latestAssess.evaluator_feedback.improvements.map(
                            (imp, i) => (
                              <div key={i} className="text-[#474554]">
                                &bull; {imp}
                              </div>
                            )
                          )}
                        </div>
                      )}
                  </div>
                )}

                {/* Appeal Form when Failed / Human Review */}
                {appealTargetId === latestAssess?.id && latestAssess && (
                  <div className="rounded-xl border border-[#5145cd]/30 bg-[#fafafc] p-4 space-y-2.5">
                    <label className="block text-xs font-bold text-[#171717]">
                      Submit Structured Appeal Rationale (min 15 characters)
                    </label>
                    <textarea
                      rows={3}
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      placeholder="Explain why your diagnostic and coaching rationale satisfies the rubric..."
                      className="w-full rounded-xl border border-[#e7e7eb] bg-white p-3 text-xs"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAppealTargetId(null)}
                        className="rounded-lg border border-[#e7e7eb] bg-white px-3 py-1.5 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={appealBusy || appealReason.trim().length < 15}
                        onClick={handleSubmitAppeal}
                        className="rounded-lg bg-[#5145cd] px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                      >
                        {appealBusy ? "Submitting..." : "Submit Appeal"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Launch / Resume / Appeal Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isCooldownActive && !isPassed && (
                      <button
                        type="button"
                        onClick={() => {
                          setEvalError(null);
                          setCanManualFallback(false);
                          if (isActiveInline) {
                            setActiveService(null);
                          } else {
                            setActiveService(code);
                            setScenarioIdx(
                              state.inProgressAssessments?.[code]?.currentIdx || 0
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>
                          {isActiveInline
                            ? "Collapse Assessment"
                            : answeredCount > 0
                            ? "Resume Assessment Here"
                            : "Start AI Assessment"}
                        </span>
                      </button>
                    )}

                    <Link
                      href={`/mentor/interview/${code}?returnTo=${encodeURIComponent(
                        "/mentor/onboarding?step=7"
                      )}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100"
                    >
                      <span>Open Full Studio</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>

                    {!isPassed &&
                      latestAssess &&
                      (!latestAppeal || latestAppeal.status !== "pending") && (
                        <button
                          type="button"
                          onClick={() => {
                            setAppealTargetId(latestAssess.id);
                            setAppealService(code);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                        >
                          <Scale className="h-3.5 w-3.5" />
                          <span>Appeal Decision</span>
                        </button>
                      )}
                  </div>
                </div>

                {/* Inline Real Scenario Assessment Workspace */}
                {isActiveInline && activeBlueprint && activeQuestion && (
                  <div className="mt-3 rounded-2xl border-2 border-[#5145cd]/25 bg-[#fafafc] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e7e7eb]">
                      <div className="text-xs font-extrabold text-[#5145cd]">
                        Scenario {scenarioIdx + 1} of{" "}
                        {activeBlueprint.questions.length} •{" "}
                        {activeQuestion.scenarioTitle}
                      </div>
                      <div className="flex gap-1.5">
                        {activeBlueprint.questions.map((q, idx) => {
                          const done =
                            (activeProgress.answers?.[q.id] || "")
                              .trim()
                              .split(/\s+/)
                              .filter(Boolean).length >= 12;
                          return (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => {
                                setScenarioIdx(idx);
                                updateServiceProgress(code, { currentIdx: idx });
                              }}
                              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border ${
                                scenarioIdx === idx
                                  ? "bg-[#5145cd] text-white border-[#5145cd]"
                                  : done
                                  ? "bg-emerald-50 text-[#16834a] border-emerald-200"
                                  : "bg-white text-[#66666f] border-[#e7e7eb]"
                              }`}
                            >
                              Q{idx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#e7e7eb] p-4 space-y-2.5">
                      <div className="text-xs font-medium text-[#66666f]">
                        <strong className="text-[#6b4c3b]">Context:</strong>{" "}
                        {activeQuestion.candidateContext}
                      </div>
                      <p className="text-sm font-semibold text-[#171717] leading-relaxed">
                        {activeQuestion.challengePrompt}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeQuestion.expectedKeyElements.map((comp) => (
                          <span
                            key={comp}
                            className="rounded-full bg-[#fafafc] border border-[#e7e7eb] px-2.5 py-0.5 text-[10px] font-semibold text-[#66666f]"
                          >
                            {comp}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span>Your Mentor Evaluation &amp; Coaching Response</span>
                        <span
                          className={`font-mono ${
                            currentWords >= 12
                              ? "text-[#16834a]"
                              : "text-amber-700"
                          }`}
                        >
                          {currentWords} words (min 12)
                        </span>
                      </div>
                      <textarea
                        rows={5}
                        value={currentAnswer}
                        onChange={(e) =>
                          updateServiceProgress(code, {
                            answers: {
                              ...(activeProgress.answers || {}),
                              [activeQuestion.id]: e.target.value,
                            },
                          })
                        }
                        placeholder="Provide specific technical/strategic critique, empathetic coaching framing, and concrete 48-hour action steps..."
                        className="w-full rounded-xl border border-[#e7e7eb] bg-white p-3.5 text-xs leading-relaxed text-[#171717] focus:border-[#5145cd] focus:outline-none"
                      />
                    </div>

                    {/* Optional Follow-Up Probe */}
                    {activeProgress.followUpQuestions?.[activeQuestion.id] ? (
                      <div className="rounded-xl border border-[#5145cd]/20 bg-indigo-50/40 p-3.5 space-y-2">
                        <div className="text-xs font-bold text-[#5145cd]">
                          AI Follow-Up Probe:{" "}
                          {activeProgress.followUpQuestions[activeQuestion.id]}
                        </div>
                        <textarea
                          rows={2}
                          value={
                            activeProgress.followUpAnswers?.[
                              activeQuestion.id
                            ] || ""
                          }
                          onChange={(e) =>
                            updateServiceProgress(code, {
                              followUpAnswers: {
                                ...(activeProgress.followUpAnswers || {}),
                                [activeQuestion.id]: e.target.value,
                              },
                            })
                          }
                          placeholder="Answer the follow-up concisely..."
                          className="w-full rounded-xl border border-[#e7e7eb] bg-white p-2.5 text-xs"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={probingFollowUp || currentWords < 10}
                        onClick={handleRequestFollowUp}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5145cd] hover:underline disabled:opacity-40"
                      >
                        {probingFollowUp ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5" />
                        )}
                        <span>Optional: Request AI Follow-Up Probe</span>
                      </button>
                    )}

                    {evalError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>{evalError}</span>
                        </div>
                        {canManualFallback && (
                          <button
                            type="button"
                            disabled={submittingEval}
                            onClick={() => void handleSubmitInlineAssessment(true)}
                            className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Submit Directly to Trust Desk Human Review Instead
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#e7e7eb]">
                      <button
                        type="button"
                        disabled={scenarioIdx === 0 || submittingEval}
                        onClick={() => {
                          const next = Math.max(0, scenarioIdx - 1);
                          setScenarioIdx(next);
                          updateServiceProgress(code, { currentIdx: next });
                        }}
                        className="rounded-xl border border-[#e7e7eb] bg-white px-3.5 py-2 text-xs font-bold disabled:opacity-40"
                      >
                        Previous Scenario
                      </button>

                      {scenarioIdx < activeBlueprint.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(
                              activeBlueprint.questions.length - 1,
                              scenarioIdx + 1
                            );
                            setScenarioIdx(next);
                            updateServiceProgress(code, { currentIdx: next });
                          }}
                          className="rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white"
                        >
                          Next Scenario
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!allScenariosReady || submittingEval}
                          onClick={() => void handleSubmitInlineAssessment(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#16834a] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {submittingEval ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Evaluating...</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>Submit Scenarios for Evaluation</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
