"use client";

import * as React from "react";
import { CheckCircle2, Plus, Sparkles, X } from "lucide-react";
import type { OnboardingDraftFormState } from "./types";

interface Step4ExpertiseProps {
  state: OnboardingDraftFormState;
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
}

const DOMAIN_OPTIONS = [
  "System Design & Distributed Systems",
  "DSA & Coding Interviews",
  "Backend & Microservices",
  "Frontend & React / Next.js",
  "AI / ML & Data Engineering",
  "Product Management & Strategy",
  "Cloud, DevOps & SRE",
  "Engineering Leadership & EM",
];

const CURATED_SKILLS = [
  "System Design (HLD/LLD)",
  "Algorithms & Data Structures",
  "Java / Spring Boot",
  "Node.js / TypeScript",
  "React / Next.js",
  "Python / FastAPI",
  "Kubernetes & Cloud Infra",
  "SQL / PostgreSQL Tuning",
  "STAR Behavioral Coaching",
  "ATS Resume Teardown",
  "LinkedIn Personal Branding",
  "Career Switch Roadmapping",
];

const AUDIENCE_SEGMENTS = [
  "College Students & Interns",
  "Fresh Graduates (0–1 YoE)",
  "Early Career Engineers (1–4 YoE)",
  "Mid-to-Senior Engineers (4–8 YoE)",
  "Career Switchers / Service-to-Product",
];

const CAREER_GOAL_OPTIONS = [
  "Crack Tier-1 Product / FAANG Loops",
  "Service-to-Product Transition",
  "ATS Shortlisting & Resume Polish",
  "System Design L4 -> L5/L6 Readiness",
  "Structured 90-Day Upskilling Roadmap",
  "Behavioral & Hiring-Manager Storytelling",
];

export function Step4Expertise({ state, onChange }: Step4ExpertiseProps) {
  const [skillInput, setSkillInput] = React.useState("");

  const toggleItem = (
    key: "selectedDomains" | "skills" | "targetAudience" | "careerGoals",
    value: string
  ) => {
    const current = state[key];
    onChange({
      [key]: current.includes(value)
        ? current.filter((x) => x !== value)
        : [...current, value],
    });
  };

  const addCustomSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (!state.skills.includes(trimmed)) {
      onChange({ skills: [...state.skills, trimmed] });
    }
    setSkillInput("");
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#e7e7eb]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
          Step 4 of 10 • Discovery &amp; Matching Signals
        </span>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
          Expertise and Skills
        </h2>
        <p className="text-xs sm:text-sm text-[#66666f] mt-1">
          Configure domains, core skills, primary specialization, candidate audiences, and supported career goals for Smart Match routing.
        </p>
      </div>

      {/* Primary Specialization */}
      <div>
        <label
          htmlFor="exp-specialization"
          className="block text-xs font-bold text-[#171717] mb-1.5"
        >
          Primary Specialization *
        </label>
        <input
          id="exp-specialization"
          type="text"
          value={state.specialization}
          onChange={(e) => onChange({ specialization: e.target.value })}
          placeholder="e.g., High-Throughput Distributed Systems & Senior Backend Loops"
          className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Domains */}
      <div className="space-y-2.5">
        <label className="block text-xs font-bold text-[#171717]">
          Primary Domains *
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DOMAIN_OPTIONS.map((dom) => {
            const active = state.selectedDomains.includes(dom);
            return (
              <button
                key={dom}
                type="button"
                onClick={() => toggleItem("selectedDomains", dom)}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#5145cd] bg-[#5145cd]/6 text-[#5145cd]"
                    : "border-[#e7e7eb] bg-[#fafafc] text-[#171717] hover:border-zinc-300"
                }`}
              >
                <span>{dom}</span>
                {active && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Granular Skills */}
      <div className="space-y-3">
        <label className="block text-xs font-bold text-[#171717]">
          Technical &amp; Coaching Skills * ({state.skills.length} selected)
        </label>
        <div className="flex flex-wrap gap-2">
          {CURATED_SKILLS.map((skill) => {
            const active = state.skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => toggleItem("skills", skill)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-[#5145cd] text-white border-[#5145cd]"
                    : "bg-[#fafafc] text-[#171717] border-[#e7e7eb] hover:border-zinc-300"
                }`}
              >
                {skill}
              </button>
            );
          })}
          {state.skills
            .filter((s) => !CURATED_SKILLS.includes(s))
            .map((custom) => (
              <span
                key={custom}
                className="inline-flex items-center gap-1 rounded-full bg-[#5145cd] px-3 py-1.5 text-xs font-semibold text-white"
              >
                {custom}
                <button
                  type="button"
                  onClick={() => toggleItem("skills", custom)}
                  aria-label={`Remove ${custom}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
        </div>

        <div className="flex items-center gap-2 max-w-sm">
          <input
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomSkill();
              }
            }}
            placeholder="Add custom skill (e.g., Kafka, GraphQL)..."
            className="flex-1 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
          />
          <button
            type="button"
            onClick={addCustomSkill}
            className="inline-flex items-center gap-1 rounded-xl border border-[#e7e7eb] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Target Audience & Supported Career Goals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-[#171717]">
            Target Candidate Audience
          </label>
          <div className="space-y-2">
            {AUDIENCE_SEGMENTS.map((seg) => {
              const active = state.targetAudience.includes(seg);
              return (
                <button
                  key={seg}
                  type="button"
                  onClick={() => toggleItem("targetAudience", seg)}
                  className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold ${
                    active
                      ? "border-[#16834a] bg-emerald-50/70 text-emerald-900"
                      : "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
                  }`}
                >
                  <span>{seg}</span>
                  {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#16834a]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-[#171717]">
            Supported Career Goals
          </label>
          <div className="space-y-2">
            {CAREER_GOAL_OPTIONS.map((goal) => {
              const active = state.careerGoals.includes(goal);
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => toggleItem("careerGoals", goal)}
                  className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold ${
                    active
                      ? "border-[#5145cd] bg-[#5145cd]/6 text-[#5145cd]"
                      : "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
                  }`}
                >
                  <span>{goal}</span>
                  {active && <Sparkles className="h-3.5 w-3.5 text-[#5145cd]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Relevant Expertise Synthesis */}
      <div>
        <label
          htmlFor="exp-summary"
          className="block text-xs font-bold text-[#171717] mb-1.5"
        >
          Relevant Mentoring &amp; Interview Panel Background
        </label>
        <textarea
          id="exp-summary"
          rows={3}
          value={state.relevantExpertiseSummary}
          onChange={(e) =>
            onChange({ relevantExpertiseSummary: e.target.value })
          }
          placeholder="e.g., Conducted 120+ L4–L6 system design & DSA interviews, reviewed 300+ engineering resumes across Tier-1 product startups."
          className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-xs text-[#171717]"
        />
      </div>
    </div>
  );
}
