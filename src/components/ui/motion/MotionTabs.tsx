"use client";

import * as React from "react";
import { motion } from "framer-motion";

export interface MotionTabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

export interface MotionTabsProps<T extends string = string> {
  items: MotionTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  className?: string;
  size?: "sm" | "md";
  tone?: "light" | "indigo";
}

export function MotionTabs<T extends string = string>({
  items,
  value,
  onChange,
  layoutId,
  className = "",
  size = "md",
  tone = "indigo",
}: MotionTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#E2E8F0] bg-[#F9F9FB] p-1 ${className}`.trim()}
    >
      {items.map((item) => {
        const active = item.id === value;
        const padClass =
          size === "sm"
            ? "px-3 py-1.5 text-xs min-h-[34px]"
            : "px-3.5 py-2 text-xs sm:text-sm min-h-[40px]";

        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-xl font-semibold transition-colors cursor-pointer select-none ${padClass} ${
              active
                ? tone === "indigo"
                  ? "text-white"
                  : "text-[#0F172A]"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className={`absolute inset-0 rounded-xl ${
                  tone === "indigo"
                    ? "bg-[#6366F1] shadow-[0_2px_10px_-2px_rgba(99,102,241,0.45)]"
                    : "bg-white border border-[#E2E8F0] shadow-xs"
                }`}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono font-bold ${
                    active
                      ? tone === "indigo"
                        ? "bg-white/20 text-white"
                        : "bg-[#EEF2FF] text-[#4F46E5]"
                      : "bg-slate-200/80 text-slate-700"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
