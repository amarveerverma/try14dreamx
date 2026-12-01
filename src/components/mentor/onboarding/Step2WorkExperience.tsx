"use client";

import * as React from "react";
import { MIN_MENTOR_YOE } from "@/config";
import {
  Briefcase,
  Check,
  Edit3,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { OnboardingDraftFormState, WorkExperienceEntry } from "./types";

interface Step2WorkExperienceProps {
  state: OnboardingDraftFormState;
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
}

const EMPTY_ROLE: WorkExperienceEntry = {
  company_name: "",
  role_title: "",
  employment_type: "full_time",
  start_date: "",
  end_date: "",
  is_current: false,
  description: "",
  relevant_expertise: [],
};

export function Step2WorkExperience({
  state,
  onChange,
}: Step2WorkExperienceProps) {
  const [editingIndex, setEditingIndex] = React.useState<number | null>(
    state.workExperiences.length === 0 ? 0 : null
  );
  const [draftRole, setDraftRole] = React.useState<WorkExperienceEntry>(
    state.workExperiences.length === 0
      ? { ...EMPTY_ROLE, is_current: true }
      : EMPTY_ROLE
  );
  const [tagInput, setTagInput] = React.useState("");
  const [roleFormError, setRoleFormError] = React.useState<string | null>(null);

  const syncPrimaryFields = (roles: WorkExperienceEntry[]) => {
    const primary = roles.find((r) => r.is_current) || roles[0];
    onChange({
      workExperiences: roles,
      currentEmployer: primary?.company_name || state.currentEmployer,
      jobTitle: primary?.role_title || state.jobTitle,
    });
  };

  const openAddNew = () => {
    setRoleFormError(null);
    setEditingIndex(-1); // -1 signifies new entry
    setDraftRole({ ...EMPTY_ROLE });
    setTagInput("");
  };

  const openEdit = (idx: number) => {
    setRoleFormError(null);
    setEditingIndex(idx);
    setDraftRole({
      ...EMPTY_ROLE,
      ...state.workExperiences[idx],
      relevant_expertise: state.workExperiences[idx].relevant_expertise || [],
    });
    setTagInput("");
  };

  const handleDelete = (idx: number) => {
    const updated = state.workExperiences.filter((_, i) => i !== idx);
    syncPrimaryFields(updated);
    if (editingIndex === idx) {
      setEditingIndex(null);
    }
  };

  const handleSaveRole = () => {
    if (!draftRole.company_name.trim() || !draftRole.role_title.trim()) {
      setRoleFormError("Company name and position title are required.");
      return;
    }
    if (!draftRole.start_date.trim()) {
      setRoleFormError("Start date (YYYY-MM) is required.");
      return;
    }
    if (!draftRole.is_current && draftRole.end_date && draftRole.end_date < draftRole.start_date) {
      setRoleFormError("End date cannot be earlier than start date.");
      return;
    }

    const cleanRole: WorkExperienceEntry = {
      ...draftRole,
      company_name: draftRole.company_name.trim(),
      role_title: draftRole.role_title.trim(),
      end_date: draftRole.is_current ? "" : draftRole.end_date,
      description: draftRole.description.trim(),
    };

    let nextList: WorkExperienceEntry[];
    if (editingIndex !== null && editingIndex >= 0 && editingIndex < state.workExperiences.length) {
      nextList = state.workExperiences.map((r, i) =>
        i === editingIndex ? cleanRole : r
      );
    } else {
      nextList = [...state.workExperiences, cleanRole];
    }

    syncPrimaryFields(nextList);
    setRoleFormError(null);
    setEditingIndex(null);
  };

  const addExpertiseTag = () => {
    const t = tagInput.trim();
    if (!t) return;
    if (!draftRole.relevant_expertise.includes(t)) {
      setDraftRole((prev) => ({
        ...prev,
        relevant_expertise: [...prev.relevant_expertise, t],
      }));
    }
    setTagInput("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 2 of 10 • Career Pedigree
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Work Experience
          </h2>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Add your engineering, product, or leadership roles. DreamX enforces a strict{" "}
            <strong>{MIN_MENTOR_YOE}+ Years of Experience</strong> standard.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3] self-start shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Experience</span>
        </button>
      </div>

      {/* Cumulative Years of Experience Bar */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-[#171717]">
            Total Industry Experience (Years) *
          </div>
          <p className="text-[11px] text-[#66666f]">
            Must be at least {MIN_MENTOR_YOE} full years of relevant professional industry experience.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="number"
            min={0}
            max={45}
            value={state.yearsOfExperience}
            onChange={(e) =>
              onChange({ yearsOfExperience: Number(e.target.value) || 0 })
            }
            className="w-24 rounded-xl border border-[#e7e7eb] bg-white px-3 py-2 text-sm font-bold text-[#171717] text-center"
          />
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              state.yearsOfExperience >= MIN_MENTOR_YOE
                ? "bg-emerald-50 text-[#16834a] border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {state.yearsOfExperience >= MIN_MENTOR_YOE
              ? "Meets 5+ YoE Bar"
              : `Requires ${MIN_MENTOR_YOE}+ YoE`}
          </span>
        </div>
      </div>

      {/* Add / Edit Role Form Drawer */}
      {editingIndex !== null && (
        <div className="rounded-2xl border-2 border-[#5145cd]/30 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#171717]">
              {editingIndex === -1
                ? "Add Work Experience"
                : `Edit Role #${editingIndex + 1}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingIndex(null)}
              className="text-zinc-400 hover:text-[#171717]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Company / Organization *
              </label>
              <input
                type="text"
                value={draftRole.company_name}
                onChange={(e) =>
                  setDraftRole((p) => ({ ...p, company_name: e.target.value }))
                }
                placeholder="e.g., Google / Swiggy / Razorpay"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Position / Title *
              </label>
              <input
                type="text"
                value={draftRole.role_title}
                onChange={(e) =>
                  setDraftRole((p) => ({ ...p, role_title: e.target.value }))
                }
                placeholder="e.g., Senior Software Engineer (L5)"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Start Date *
              </label>
              <input
                type="month"
                value={draftRole.start_date}
                onChange={(e) =>
                  setDraftRole((p) => ({ ...p, start_date: e.target.value }))
                }
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-[#171717]">
                  End Date
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5145cd] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftRole.is_current}
                    onChange={(e) =>
                      setDraftRole((p) => ({
                        ...p,
                        is_current: e.target.checked,
                        end_date: e.target.checked ? "" : p.end_date,
                      }))
                    }
                  />
                  Currently work here
                </label>
              </div>
              <input
                type="month"
                disabled={draftRole.is_current}
                value={draftRole.is_current ? "" : draftRole.end_date}
                onChange={(e) =>
                  setDraftRole((p) => ({ ...p, end_date: e.target.value }))
                }
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717] disabled:bg-zinc-100 disabled:text-zinc-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#171717] mb-1">
              Role Scope &amp; Key Achievements
            </label>
            <textarea
              rows={3}
              value={draftRole.description}
              onChange={(e) =>
                setDraftRole((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Summarize systems architected, scale handled, hiring committees served on, or leadership scope..."
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#171717]">
              Relevant Expertise Applied in This Role
            </label>
            <div className="flex flex-wrap gap-1.5">
              {draftRole.relevant_expertise.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-[#5145cd]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5145cd]"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      setDraftRole((p) => ({
                        ...p,
                        relevant_expertise: p.relevant_expertise.filter(
                          (x) => x !== tag
                        ),
                      }))
                    }
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-sm">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addExpertiseTag();
                  }
                }}
                placeholder="e.g., Kafka, System Design, Go, Hiring Panel"
                className="flex-1 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={addExpertiseTag}
                className="rounded-xl border border-[#e7e7eb] bg-white px-3 py-1.5 text-xs font-bold hover:bg-zinc-100"
              >
                Add Tag
              </button>
            </div>
          </div>

          {roleFormError && (
            <p className="text-xs font-medium text-rose-600">{roleFormError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingIndex(null)}
              className="rounded-xl border border-[#e7e7eb] bg-white px-4 py-2 text-xs font-semibold text-[#66666f]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveRole}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save Role</span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Work Experience Cards */}
      {state.workExperiences.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e7e7eb] bg-[#fafafc] p-8 text-center space-y-2">
          <Briefcase className="h-7 w-7 text-zinc-400 mx-auto" />
          <p className="text-xs font-semibold text-[#171717]">
            No work experience entries added yet
          </p>
          <p className="text-[11px] text-[#66666f]">
            Click &ldquo;Add Experience&rdquo; above to add your current and previous industry roles.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {state.workExperiences.map((exp, idx) => (
            <div
              key={`${exp.company_name}-${idx}`}
              className="rounded-2xl border border-[#e7e7eb] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#171717]">
                    {exp.role_title}
                  </span>
                  <span className="text-xs font-semibold text-[#5145cd]">
                    @ {exp.company_name}
                  </span>
                  {exp.is_current && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834a]">
                      Current
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono text-[#66666f]">
                  {exp.start_date || "Start N/A"} &rarr;{" "}
                  {exp.is_current ? "Present" : exp.end_date || "End N/A"}
                </div>
                {exp.description && (
                  <p className="text-xs text-[#474554] leading-relaxed">
                    {exp.description}
                  </p>
                )}
                {exp.relevant_expertise && exp.relevant_expertise.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {exp.relevant_expertise.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-[#fafafc] border border-[#e7e7eb] px-2 py-0.5 text-[11px] font-medium text-[#171717]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(idx)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-zinc-100"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(idx)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
