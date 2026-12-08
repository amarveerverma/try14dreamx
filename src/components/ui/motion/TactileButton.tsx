"use client";

import * as React from "react";
import Link from "next/link";

export interface TactileButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "accent" | "secondary" | "ghost" | "dark";
  size?: "sm" | "md" | "lg";
  href?: string;
}

const VARIANT_CLASSES: Record<NonNullable<TactileButtonProps["variant"]>, string> = {
  primary:
    "bg-[#6366F1] hover:bg-[#4F46E5] text-white shadow-[0_2px_10px_-2px_rgba(99,102,241,0.45)] border border-transparent",
  accent:
    "bg-[#8B5CF6] hover:bg-[#7C3AED] text-white shadow-[0_2px_10px_-2px_rgba(139,92,246,0.45)] border border-transparent",
  secondary:
    "bg-white hover:bg-[#F9F9FB] text-[#0F172A] border border-[#E2E8F0] hover:border-[#6366F1]/40 shadow-xs",
  ghost:
    "bg-transparent hover:bg-[#EEF2FF] text-[#475569] hover:text-[#4F46E5] border border-transparent",
  dark:
    "bg-[#0F172A] hover:bg-[#1E293B] text-white border border-slate-800 shadow-sm",
};

const SIZE_CLASSES: Record<NonNullable<TactileButtonProps["size"]>, string> = {
  sm: "px-3.5 py-2 text-xs rounded-xl min-h-[38px] md:min-h-0",
  md: "px-4.5 py-2.5 text-xs sm:text-sm rounded-xl min-h-[44px]",
  lg: "px-6 py-3 text-sm rounded-xl min-h-[46px]",
};

export function TactileButton({
  variant = "primary",
  size = "md",
  href,
  className = "",
  children,
  type = "button",
  ...rest
}: TactileButtonProps) {
  const classes = `tactile tactile-target inline-flex items-center justify-center gap-2 font-semibold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim();

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
