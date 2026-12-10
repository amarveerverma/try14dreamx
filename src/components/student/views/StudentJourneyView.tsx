"use client";

import * as React from "react";
import {
  Flag,
  CheckCircle2,
  Circle,
  ArrowRight,
  Plus,
  Info,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import { StudentStatusBadge } from "../ui/StudentStatusBadge";
import {
  CareerJourneyTask,
  JourneyStage,
  VoluntaryOutcome,
  getServiceById,
} from "../types";

export interface StudentJourneyViewProps {
  stages: JourneyStage[];
  tasks?: CareerJourneyTask[];
  outcomes: VoluntaryOutcome[];
  onAddVoluntaryOutcome: (category: string, title: string) => void;
  onAddTask?: (title: string, priority: "high" | "medium" | "low") => void;
  onUpdateTaskStatus?: (
    taskId: string,
    status: "accepted" | "in_progress" | "completed" | "dismissed"
  ) => void;
  onStartBooking: (serviceId: string) => void;
}

export function StudentJourneyView({
  stages,
  tasks = [],
  outcomes,
  onAddVoluntaryOutcome,
  onAddTask,
  onUpdateTaskStatus,
  onStartBooking,
}: StudentJourneyViewProps) {
  const [outcomeCategory, setOutcomeCategory] = React.useState<string>("Application Sent");
  const [outcomeTitle, setOutcomeTitle] = React.useState<string>("");
  const [newTaskTitle, setNewTaskTitle] = React.useState<string>("");
  const [newTaskPriority, setNewTaskPriority] = React.useState<"high" | "medium" | "low">("medium");

  const proposedTasks = tasks.filter((t) => t.status === "proposed");
  const activeTasks = tasks.filter((t) =>
    ["accepted", "in_progress", "completed"].includes(t.status)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-3">
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">Guided Career Journey</h1>
        <p className="text-sm text-zinc-600 max-w-3xl">
          Connects your onboarding goals, optional 8-D readiness evidence, mentor deliverable
          action items, and voluntary career milestones. Progress never advances automatically just
          because a session was purchased—you review and accept mentor recommendations explicitly.
        </p>
      </div>

      {/* Mentor Report Proposals waiting Student Review */}
      {proposedTasks.length > 0 && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#5145cd]" />
                Proposed Mentor Action Items ({proposedTasks.length})
              </h2>
              <p className="text-xs text-indigo-900/80 mt-0.5">
                Suggested inside your completed mentor deliverable reports. Review and explicitly
                accept the tasks you want on your active roadmap.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {proposedTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-xl border border-indigo-200 bg-white p-3.5 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#5145cd] bg-indigo-50 px-2 py-0.5 rounded">
                      {task.serviceCode || "MENTOR REPORT"}
                    </span>
                    <span className="text-[11px] font-semibold uppercase text-amber-700">
                      Proposed
                    </span>
                  </div>
                  <p className="font-bold text-zinc-900">{task.title}</p>
                  {task.description && <p className="text-zinc-600">{task.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateTaskStatus?.(task.id, "accepted")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#5145cd] hover:bg-[#4035b3] text-white px-3 py-1.5 font-semibold cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept to Journey
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTaskStatus?.(task.id, "dismissed")}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 px-3 py-1.5 font-semibold cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Stages & Action Tasks */}
        <div className="lg:col-span-8 space-y-5">
          {/* Active & Completed Action Tasks */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 pb-3">
              <div>
                <h2 className="text-base font-bold text-zinc-900">
                  Accepted Career Tasks &amp; Action Plan ({activeTasks.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  Track mentor action items you accepted alongside your own goals.
                </p>
              </div>
            </div>

            {onAddTask && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newTaskTitle.trim()) {
                    onAddTask(newTaskTitle.trim(), newTaskPriority);
                    setNewTaskTitle("");
                  }
                }}
                className="flex flex-wrap gap-2 text-xs"
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a personal milestone task (e.g. Finish 2 system design case studies)..."
                  className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 bg-white px-3 py-2"
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) =>
                    setNewTaskPriority(e.target.value as "high" | "medium" | "low")
                  }
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
                >
                  <option value="high">High Priority</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 text-white px-3.5 py-2 font-semibold hover:bg-zinc-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Task
                </button>
              </form>
            )}

            {activeTasks.length === 0 ? (
              <p className="text-xs text-zinc-500 py-3">
                No active tasks yet. Accept mentor action items after a session or add a personal task above.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeTasks.map((task) => {
                  const isDone = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isDone
                          ? "border-emerald-200 bg-emerald-50/45"
                          : "border-zinc-200 bg-zinc-50/70"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-zinc-200 text-zinc-600">
                            {task.sourceType === "mentor_report"
                              ? `Mentor (${task.serviceCode || "Session"})`
                              : "Personal Goal"}
                          </span>
                          <span className="text-[11px] font-semibold uppercase text-zinc-500">
                            {task.priority}
                          </span>
                          <StudentStatusBadge
                            label={
                              isDone
                                ? "Completed"
                                : task.status === "in_progress"
                                ? "In Progress"
                                : "Accepted"
                            }
                            tone={isDone ? "success" : "primary"}
                          />
                        </div>
                        <p className={`font-semibold text-zinc-900 ${isDone ? "line-through text-zinc-500" : ""}`}>
                          {task.title}
                        </p>
                        {task.description && <p className="text-zinc-600">{task.description}</p>}
                        {task.microSteps && task.microSteps.length > 0 && (
                          <ul className="mt-1.5 list-disc pl-4 space-y-0.5 text-[11px] text-zinc-700">
                            {task.microSteps.map((ms, mIdx) => (
                              <li key={mIdx}>{ms}</li>
                            ))}
                          </ul>
                        )}
                        {task.practicePrompts && task.practicePrompts.length > 0 && (
                          <p className="mt-1 text-[11px] text-[#5145cd] font-medium">
                            Practice Prompt: {task.practicePrompts[0]}
                          </p>
                        )}
                      </div>

                      {onUpdateTaskStatus && (
                        <div className="flex items-center gap-2 shrink-0">
                          {!isDone && task.status !== "in_progress" && (
                            <button
                              type="button"
                              onClick={() => onUpdateTaskStatus(task.id, "in_progress")}
                              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                            >
                              Start
                            </button>
                          )}
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => onUpdateTaskStatus(task.id, "completed")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 font-semibold text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Guided Progression Stages */}
          {stages.map((stg) => (
            <section
              key={stg.id}
              className={`rounded-2xl border bg-white/94 backdrop-blur-md p-5 shadow-xs space-y-3.5 ${
                stg.status === "Current Stage"
                  ? "border-[#5145cd] ring-2 ring-[#5145cd]/15"
                  : "border-white/80"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-zinc-900">{stg.title}</h2>
                <div className="flex items-center gap-2">
                  {stg.completedDate && (
                    <span className="text-xs font-mono text-zinc-500">
                      Completed {stg.completedDate}
                    </span>
                  )}
                  <StudentStatusBadge
                    label={stg.status}
                    tone={
                      stg.status === "Completed"
                        ? "success"
                        : stg.status === "Current Stage"
                        ? "primary"
                        : "neutral"
                    }
                  />
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-600">{stg.description}</p>

              {/* Requirements Checklist */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/75 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-zinc-800">Stage Evidence Requirements</p>
                <ul className="space-y-2">
                  {stg.requirements.map((req) => (
                    <li key={req.id} className="flex items-start gap-2.5 text-xs">
                      {req.met ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold text-zinc-900">{req.label}</p>
                        <p className="text-zinc-600">{req.evidenceNote}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {stg.status !== "Completed" && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-semibold text-zinc-500">Relevant Services:</span>
                  {stg.recommendedServiceIds.map((sid) => {
                    const svc = getServiceById(sid);
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onStartBooking(sid)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-[#4035b3] hover:bg-indigo-100 cursor-pointer"
                      >
                        {svc.id} · {svc.name}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Right: Voluntary Career Milestones Log */}
        <div className="lg:col-span-4 space-y-4">
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2">
                <Flag className="h-4 w-4 text-[#5145cd]" />
                Career Milestones Log
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Voluntarily track search outcomes and completed journey evidence (explicitly
                labelled Self-Reported).
              </p>
            </div>

            <div className="space-y-2.5">
              {outcomes.length === 0 ? (
                <p className="text-xs text-zinc-500 py-2">
                  No milestones logged yet. Record applications, shortlists, or offers below.
                </p>
              ) : (
                outcomes.map((out) => (
                  <div
                    key={out.id}
                    className="rounded-xl border border-zinc-200 bg-zinc-50/75 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#4035b3]">{out.category}</span>
                      <StudentStatusBadge
                        label={out.verificationState}
                        tone="neutral"
                        showIcon={false}
                      />
                    </div>
                    <p className="text-zinc-800 font-medium">{out.title}</p>
                    <p className="text-[11px] font-mono text-zinc-500">{out.recordedDate}</p>
                  </div>
                ))
              )}
            </div>

            {/* Add Milestone Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (outcomeTitle.trim()) {
                  onAddVoluntaryOutcome(outcomeCategory, outcomeTitle.trim());
                  setOutcomeTitle("");
                }
              }}
              className="rounded-xl border border-dashed border-zinc-300 p-3.5 space-y-2.5"
            >
              <p className="text-xs font-semibold text-zinc-800 flex items-center gap-1">
                <Plus className="h-3.5 w-3.5 text-[#5145cd]" />
                Record Voluntary Milestone
              </p>
              <select
                value={outcomeCategory}
                onChange={(e) => setOutcomeCategory(e.target.value)}
                aria-label="Milestone category"
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="Resume Ready">Resume Ready</option>
                <option value="Application Sent">Application Sent</option>
                <option value="Interview Shortlist">Interview Shortlist</option>
                <option value="Offer Received">Offer Received</option>
              </select>
              <input
                type="text"
                value={outcomeTitle}
                onChange={(e) => setOutcomeTitle(e.target.value)}
                placeholder="e.g., Passed technical phone screen..."
                aria-label="Milestone summary"
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer"
              >
                Save Self-Reported Milestone
              </button>
            </form>

            <p className="text-[11px] text-zinc-500 flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              DreamX never publishes unverified outcome claims or guaranteed placement percentages.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
