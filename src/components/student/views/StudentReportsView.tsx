"use client";

import * as React from "react";
import {
  FileSpreadsheet,
  Printer,
  Lock,
  Clock,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Loader2,
} from "lucide-react";
import { motion } from "framer-motion";
import { StudentModal } from "../ui/StudentModal";
import { FixVerificationPanel } from "../FixVerificationPanel";
import { StudentStatusBadge } from "../ui/StudentStatusBadge";
import { StudentReport, StudentBooking, getServiceById } from "../types";
import { MotionCard } from "@/components/ui/motion";

export interface StudentReportsViewProps {
  reports: StudentReport[];
  bookings: StudentBooking[];
  initialReportId?: string;
  onStartBooking: (serviceId: string) => void;
  onOpenJourney?: () => void;
}

export function StudentReportsView({
  reports,
  bookings,
  initialReportId,
  onStartBooking,
  onOpenJourney,
}: StudentReportsViewProps) {
  const [selectedReport, setSelectedReport] = React.useState<StudentReport | null>(null);
  const [aiPlanLoading, setAiPlanLoading] = React.useState(false);
  const [aiPlanMessage, setAiPlanMessage] = React.useState<string | null>(null);
  const [asyncReviews, setAsyncReviews] = React.useState<
    Array<{
      id: string;
      service_code: string;
      status: string;
      mentor_video_link: string | null;
      mentor_teardown_json: {
        verdictSummary?: string;
        top3Fixes?: string[];
        lineByLineFindings?: string;
      };
      sla_deadline_at: string;
    }>
  >([]);

  React.useEffect(() => {
    fetch("/api/async-reviews/queue", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.reviews)) setAsyncReviews(j.reviews);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (initialReportId) {
      const found = reports.find((r) => r.id === initialReportId);
      if (found) setSelectedReport(found);
    }
  }, [initialReportId, reports]);

  const pendingDeliverables = bookings.filter(
    (b) =>
      b.status !== "Cancelled" &&
      (b.reportStatus === "Awaiting session" ||
        b.reportStatus === "Report pending (48h SLA)" ||
        b.reportStatus === "Report delayed")
  );

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <MotionCard className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            My Reports & Action Plans
          </h1>
          <p className="mt-1 text-sm text-[#475569] max-w-3xl">
            Every completed DreamX 1:1 session delivers a structured, service-specific report and
            action plan targeted within <strong>48 hours</strong>. Reports are stored privately and
            retrieved via authorized access only.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#475569] shrink-0">
          <Lock className="h-4 w-4 text-[#6366F1]" />
          <span>Short-Lived Authorized Access</span>
        </div>
      </MotionCard>

      {/* Delivered Reports List */}
      <MotionCard className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Delivered Mentor Reports ({reports.length})
          </h2>
          <span className="text-xs text-[#475569]">Accessible Web View + Print/PDF</span>
        </div>

        {reports.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#475569]">
            No delivered reports yet. Completed session reports appear here within 48 hours.
          </div>
        ) : (
          <div className="space-y-3.5">
            {reports.map((rpt) => {
              const svc = getServiceById(rpt.serviceId);
              const author =
                rpt.versions[rpt.versions.length - 1]?.authorName ?? "Verified Mentor";
              return (
                <article
                  key={rpt.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#6366F1]/40 transition-colors"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#475569]">
                        {rpt.id} · {rpt.bookingRef}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#6366F1] bg-[#EEF2FF] px-2 py-0.5 rounded border border-[#E6E4FE]">
                        {svc.id}
                      </span>
                      <StudentStatusBadge label="Report delivered" tone="success" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">{svc.deliverableName}</h3>
                    <p className="text-xs text-[#475569] line-clamp-2">{rpt.summary}</p>
                    <p className="text-xs text-[#475569]">
                      Mentor: <strong className="text-[#0F172A]">{author}</strong> · Session:{" "}
                      {rpt.sessionDate} · {rpt.slaRemainingLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedReport(rpt)}
                      className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] cursor-pointer shadow-xs shadow-[#6366F1]/25"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Open Full Report
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </MotionCard>

      {/* Pending Deliverables Section */}
      <MotionCard className="p-5 sm:p-6 space-y-4">
        <div className="border-b border-zinc-200/80 pb-3">
          <h2 className="text-base font-semibold text-zinc-900">
            Awaiting Session / Pending Deliverables ({pendingDeliverables.length})
          </h2>
          <p className="text-xs text-zinc-500">
            Target delivery is within 48 hours after your session concludes. Delayed reports
            automatically escalate to Operations.
          </p>
        </div>

        {pendingDeliverables.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3">No pending reports waiting right now.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pendingDeliverables.map((b) => {
              const svc = getServiceById(b.serviceId);
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-zinc-600">{b.bookingRef}</span>
                    <StudentStatusBadge label={b.reportStatus} tone="info" />
                  </div>
                  <p className="font-bold text-zinc-900">
                    {svc.id} · {svc.deliverableName}
                  </p>
                  <p className="text-zinc-600 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    {b.dateLabel} · {b.timeLabel}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </MotionCard>

      {/* Async Roast & Fix Teardowns + 7-Day Fix Verification (A01-A04 Only) */}
      <MotionCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Async Roast &amp; Fix Teardowns ({asyncReviews.length})
            </h2>
            <span className="text-xs text-[#475569]">
              A01–A04 Written Teardowns, &le;5m Video Playback &amp; 7-Day Fix Verification (₹149)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onStartBooking("A01")}
            className="tactile inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100 cursor-pointer"
          >
            Book Async Roast (From ₹199)
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {asyncReviews.length === 0 ? (
          <p className="text-xs text-[#475569] py-2">
            No Async Roast &amp; Fix teardowns yet. Book an instant A01–A04 Roast (Resume, LinkedIn, GitHub Portfolio, or Full Profile) without waiting for live calendar slots—then use 7-Day Fix Verification (₹149) once your teardown is delivered.
          </p>
        ) : (
          <div className="space-y-3">
            {asyncReviews.map((ar) => (
              <div
                key={ar.id}
                className="rounded-xl border border-indigo-200 bg-indigo-50/35 p-4 text-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#4F46E5]">
                    {ar.service_code} · {getServiceById(ar.service_code).name}
                  </span>
                  <StudentStatusBadge
                    label={ar.status === "submitted" ? "Teardown Delivered" : ar.status}
                    tone={ar.status === "submitted" ? "success" : "info"}
                  />
                </div>
                {ar.status === "submitted" ? (
                  <div className="space-y-3 text-[#0F172A]">
                    {ar.mentor_teardown_json?.verdictSummary && (
                      <p className="font-semibold">{ar.mentor_teardown_json.verdictSummary}</p>
                    )}
                    {Array.isArray(ar.mentor_teardown_json?.top3Fixes) &&
                      ar.mentor_teardown_json.top3Fixes.length > 0 && (
                        <ul className="list-disc pl-4 space-y-0.5 text-amber-950">
                          {ar.mentor_teardown_json.top3Fixes.map((fix, i) => (
                            <li key={i}>{fix}</li>
                          ))}
                        </ul>
                      )}
                    {ar.mentor_teardown_json?.lineByLineFindings && (
                      <p className="text-[#475569] whitespace-pre-wrap">
                        {ar.mentor_teardown_json.lineByLineFindings}
                      </p>
                    )}
                    {ar.mentor_video_link && (
                      <a
                        href={ar.mentor_video_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#6366F1] px-3 py-1.5 font-semibold text-white hover:bg-[#4F46E5]"
                      >
                        Watch Mentor Teardown Video →
                      </a>
                    )}
                    <FixVerificationPanel
                      asyncReviewId={ar.id}
                      weaknesses={(ar.mentor_teardown_json?.top3Fixes || []).map((fix) => ({
                        weakness: fix,
                      }))}
                    />
                  </div>
                ) : (
                  <p className="text-[#475569]">
                    Queued in mentor async desk (48h SLA target:{" "}
                    {new Date(ar.sla_deadline_at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
                    ).
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </MotionCard>

      {/* Full 11-Section Report Modal */}
      <StudentModal
        open={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        maxWidthClass="max-w-3xl"
        title={
          selectedReport
            ? `${getServiceById(selectedReport.serviceId).deliverableName} (${selectedReport.id})`
            : "Report"
        }
        subtitle="Authorized Student Web View · Private Storage Protected (frontend.md 16.2 & 16.4)"
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => setSelectedReport(null)}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Close Report
            </button>
          </>
        }
      >
        {selectedReport && (
          <div className="space-y-5 text-xs sm:text-sm">
            {/* Header Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs">
              <div>
                <span className="text-zinc-500 block">1. Student & Context</span>
                <strong className="text-zinc-900 block mt-0.5">{selectedReport.studentName}</strong>
                <span className="text-zinc-600">{selectedReport.targetRole}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">2. Service & Session Date</span>
                <strong className="text-zinc-900 block mt-0.5">
                  {selectedReport.serviceId} · {getServiceById(selectedReport.serviceId).name}
                </strong>
                <span className="text-zinc-600">{selectedReport.sessionDate}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">3. Verified Mentor</span>
                <strong className="text-zinc-900 block mt-0.5">
                  {selectedReport.versions[0]?.authorName ?? "Approved Mentor"}
                </strong>
                <span className="text-zinc-600">{selectedReport.bookingRef}</span>
              </div>
            </div>

            {/* Verdict Card (Blind-Released Hire / Readiness Stance) */}
            {selectedReport.verdict && (
              <div
                className={`rounded-xl border p-4 space-y-1.5 text-xs ${
                  selectedReport.verdict === "strong_hire"
                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                    : selectedReport.verdict === "lean_hire"
                    ? "border-amber-300 bg-amber-50/70 text-amber-950"
                    : "border-rose-300 bg-rose-50/70 text-rose-950"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wider">
                    Mentor Readiness Verdict:{" "}
                    {selectedReport.verdict === "strong_hire"
                      ? "Strong Hire / Ready Now"
                      : selectedReport.verdict === "lean_hire"
                      ? "Lean Hire / Close"
                      : "Not Ready Yet"}
                  </span>
                  <span className="text-[11px] font-mono opacity-80">Independent Blind Assessment</span>
                </div>
                {selectedReport.verdictRationale && (
                  <p className="leading-relaxed">{selectedReport.verdictRationale}</p>
                )}
              </div>
            )}

            {/* Top-3 Evidence-Backed Weaknesses */}
            {selectedReport.weaknessesJson && selectedReport.weaknessesJson.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Evidence-Backed Priority Improvements (Top {selectedReport.weaknessesJson.length})
                </h3>
                <div className="space-y-2">
                  {selectedReport.weaknessesJson.map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-200 bg-amber-50/45 p-3.5 text-xs space-y-1"
                    >
                      <div className="font-bold text-amber-950">
                        #{idx + 1}: {w.weakness}
                      </div>
                      {w.evidence_example && (
                        <p className="text-amber-900">
                          <strong>Observed Evidence:</strong> {w.evidence_example}
                        </p>
                      )}
                      {w.practical_step && (
                        <p className="text-emerald-900">
                          <strong>Practical Fix:</strong> {w.practical_step}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assessment Purpose */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                4. Assessment Purpose
              </h3>
              <p className="text-zinc-700 mt-1">{selectedReport.assessmentPurpose}</p>
            </div>

            {/* Summary */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                5. Summary
              </h3>
              <p className="mt-1 text-[#0F172A] leading-relaxed rounded-xl border border-[#E6E4FE] border-l-4 border-l-[#8B5CF6] bg-[#F5F3FF]/60 p-3.5">
                {selectedReport.summary}
              </p>
            </div>

            {/* Rubric Observations */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                6. Dimension-Level & Service Rubric Observations
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedReport.rubricScores.map((rubric, rIdx) => (
                  <motion.div
                    key={rubric.criterionId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: rIdx * 0.04 }}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs hover:border-[#6366F1]/40 transition-colors"
                  >
                    <div className="flex justify-between font-semibold text-[#0F172A]">
                      <span>{rubric.label}</span>
                      <span className="font-mono text-[#6366F1]">{rubric.rating}/5</span>
                    </div>
                    <p className="text-[#475569] mt-1">{rubric.observation}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Strengths & Improvement Areas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/55 p-3.5 text-xs">
                <h3 className="font-bold uppercase tracking-wider text-emerald-900">
                  7. Strengths
                </h3>
                <ul className="mt-1.5 space-y-1 text-emerald-950 list-disc pl-4">
                  {selectedReport.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/55 p-3.5 text-xs">
                <h3 className="font-bold uppercase tracking-wider text-amber-900">
                  8. Improvement Areas
                </h3>
                <ul className="mt-1.5 space-y-1 text-amber-950 list-disc pl-4">
                  {selectedReport.improvementAreas.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Action Plan & AI Improvement Assistant */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  9. Action Plan
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiPlanLoading}
                    onClick={async () => {
                      if (!selectedReport) return;
                      setAiPlanLoading(true);
                      setAiPlanMessage(null);
                      try {
                        const res = await fetch("/api/ai/improvement-plan", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ reportId: selectedReport.id }),
                        });
                        const json = await res.json();
                        if (!res.ok) {
                          setAiPlanMessage(json.error || "Could not generate AI Improvement Plan.");
                        } else {
                          setAiPlanMessage(
                            `Created ${json.tasksInserted} Career Journey micro-task(s): ${json.readinessPrepSummary}`
                          );
                        }
                      } finally {
                        setAiPlanLoading(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
                  >
                    {aiPlanLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    )}
                    <span>Generate AI Improvement Plan</span>
                  </button>
                  {onOpenJourney && selectedReport.actionPlan.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReport(null);
                        onOpenJourney();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145cd] hover:underline cursor-pointer"
                    >
                      Open Career Journey →
                    </button>
                  )}
                </div>
              </div>
              {aiPlanMessage && (
                <div className="rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2 text-xs text-violet-950">
                  {aiPlanMessage}
                </div>
              )}
              {selectedReport.actionPlan.map((act, idx) => (
                <div
                  key={act.id}
                  className="rounded-xl border border-zinc-200 bg-white p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="flex items-start gap-2 text-zinc-800">
                    <CheckCircle2 className="h-4 w-4 text-[#5145cd] shrink-0 mt-0.5" />
                    <span>
                      <strong>Step {idx + 1}:</strong> {act.action}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                    {act.priority} · {act.timeframe}
                  </span>
                </div>
              ))}
            </div>

            {/* Live session reports route straight to Next Steps (V01 Fix Verification applies strictly to A01-A04 Async Roasts above) */}

            {/* Suggested Next Steps */}
            {selectedReport.suggestedNextSteps.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  10. Suggested Next Steps
                </h3>
                {selectedReport.suggestedNextSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-indigo-200 bg-indigo-50/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      {step.recommendedServiceId && (
                        <p className="font-bold text-indigo-950">
                          {step.recommendedServiceId} —{" "}
                          {getServiceById(step.recommendedServiceId).name}
                        </p>
                      )}
                      <p className="text-zinc-700 mt-0.5">{step.reason}</p>
                    </div>
                    {step.recommendedServiceId && (
                      <button
                        type="button"
                        onClick={() => {
                          const sid = step.recommendedServiceId!;
                          setSelectedReport(null);
                          onStartBooking(sid);
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#5145cd] px-3 py-1.5 font-semibold text-white hover:bg-[#4035b3]"
                      >
                        Book {step.recommendedServiceId}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Assessment Limitations & Versions Audit Trail */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-600 space-y-1.5">
              <p>
                <strong className="text-zinc-800">11. Assessment Limitations:</strong>{" "}
                {selectedReport.assessmentLimitations}
              </p>
              {selectedReport.versions.map((ver) => (
                <p
                  key={ver.version}
                  className="font-mono text-[11px] text-zinc-500 flex items-center gap-1"
                >
                  <RotateCcw className="h-3 w-3" />
                  {ver.version} · {ver.createdAt} · {ver.authorName} ({ver.changeNote})
                </p>
              ))}
            </div>
          </div>
        )}
      </StudentModal>
    </div>
  );
}
