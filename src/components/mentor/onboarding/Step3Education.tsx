"use client";

import * as React from "react";
import { Check, Edit3, GraduationCap, Plus, Trash2, X } from "lucide-react";
import type { EducationEntry, OnboardingDraftFormState } from "./types";

interface Step3EducationProps {
  state: OnboardingDraftFormState;
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
}

const EMPTY_EDU: EducationEntry = {
  institution_name: "",
  degree: "",
  field_of_study: "",
  graduation_date: "",
  details: "",
};

export function Step3Education({ state, onChange }: Step3EducationProps) {
  const [editingIndex, setEditingIndex] = React.useState<number | null>(
    state.educationList.length === 0 ? 0 : null
  );
  const [draftEdu, setDraftEdu] = React.useState<EducationEntry>(EMPTY_EDU);
  const [formErr, setFormErr] = React.useState<string | null>(null);

  const openAddNew = () => {
    setFormErr(null);
    setEditingIndex(-1);
    setDraftEdu({ ...EMPTY_EDU });
  };

  const openEdit = (idx: number) => {
    setFormErr(null);
    setEditingIndex(idx);
    setDraftEdu({ ...EMPTY_EDU, ...state.educationList[idx] });
  };

  const handleRemove = (idx: number) => {
    onChange({
      educationList: state.educationList.filter((_, i) => i !== idx),
    });
    if (editingIndex === idx) setEditingIndex(null);
  };

  const handleSave = () => {
    if (!draftEdu.institution_name.trim() || !draftEdu.degree.trim()) {
      setFormErr("Institution name and degree are required.");
      return;
    }

    const clean: EducationEntry = {
      institution_name: draftEdu.institution_name.trim(),
      degree: draftEdu.degree.trim(),
      field_of_study: draftEdu.field_of_study.trim(),
      graduation_date: draftEdu.graduation_date.trim(),
      details: draftEdu.details.trim(),
    };

    const next =
      editingIndex !== null && editingIndex >= 0 && editingIndex < state.educationList.length
        ? state.educationList.map((e, i) => (i === editingIndex ? clean : e))
        : [...state.educationList, clean];

    onChange({ educationList: next });
    setEditingIndex(null);
    setFormErr(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 3 of 10 • Academic Pedigree
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Education
          </h2>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Add universities, degrees, specializations, or certifications that strengthen candidate trust.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3] self-start shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Education</span>
        </button>
      </div>

      {editingIndex !== null && (
        <div className="rounded-2xl border-2 border-[#5145cd]/30 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#171717]">
              {editingIndex === -1
                ? "Add Education Record"
                : `Edit Education #${editingIndex + 1}`}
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
                Institution / University *
              </label>
              <input
                type="text"
                value={draftEdu.institution_name}
                onChange={(e) =>
                  setDraftEdu((p) => ({ ...p, institution_name: e.target.value }))
                }
                placeholder="e.g., IIT Delhi / NIT Surathkal / BITS Pilani"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Degree / Credential *
              </label>
              <input
                type="text"
                value={draftEdu.degree}
                onChange={(e) =>
                  setDraftEdu((p) => ({ ...p, degree: e.target.value }))
                }
                placeholder="e.g., B.Tech, M.Tech, MS, MBA"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Field of Study
              </label>
              <input
                type="text"
                value={draftEdu.field_of_study}
                onChange={(e) =>
                  setDraftEdu((p) => ({ ...p, field_of_study: e.target.value }))
                }
                placeholder="e.g., Computer Science & Engineering"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Graduation Date
              </label>
              <input
                type="month"
                value={draftEdu.graduation_date}
                onChange={(e) =>
                  setDraftEdu((p) => ({ ...p, graduation_date: e.target.value }))
                }
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#171717] mb-1">
              Education Details (Honors, Thesis, Activities)
            </label>
            <textarea
              rows={2}
              value={draftEdu.details}
              onChange={(e) =>
                setDraftEdu((p) => ({ ...p, details: e.target.value }))
              }
              placeholder="Optional: academic honors, distributed systems thesis, ACM ICPC / teaching assistantship..."
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
            />
          </div>

          {formErr && (
            <p className="text-xs font-medium text-rose-600">{formErr}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingIndex(null)}
              className="rounded-xl border border-[#e7e7eb] bg-white px-4 py-2 text-xs font-semibold text-[#66666f]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save Education</span>
            </button>
          </div>
        </div>
      )}

      {state.educationList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e7e7eb] bg-[#fafafc] p-8 text-center space-y-2">
          <GraduationCap className="h-7 w-7 text-zinc-400 mx-auto" />
          <p className="text-xs font-semibold text-[#171717]">
            No education entries added yet
          </p>
          <p className="text-[11px] text-[#66666f]">
            Click &ldquo;Add Education&rdquo; above to list your degree or academic credentials.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {state.educationList.map((edu, idx) => (
            <div
              key={`${edu.institution_name}-${idx}`}
              className="rounded-2xl border border-[#e7e7eb] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-extrabold text-[#171717]">
                  {edu.degree}
                  {edu.field_of_study ? ` • ${edu.field_of_study}` : ""}
                </div>
                <div className="text-xs font-semibold text-[#5145cd]">
                  {edu.institution_name}
                </div>
                {edu.graduation_date && (
                  <div className="text-xs font-mono text-[#66666f]">
                    Graduated {edu.graduation_date}
                  </div>
                )}
                {edu.details && (
                  <p className="text-xs text-[#474554] pt-1">{edu.details}</p>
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
                  onClick={() => handleRemove(idx)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
