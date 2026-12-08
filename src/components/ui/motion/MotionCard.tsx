"use client";

import * as React from "react";

export interface MotionCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: "light" | "dark";
  disableSpotlight?: boolean;
}

export function MotionCard({
  children,
  className = "",
  variant = "light",
  disableSpotlight = false,
  onPointerMove,
  ...rest
}: MotionCardProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!disableSpotlight && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      ref.current.style.setProperty("--mx", `${x.toFixed(2)}%`);
      ref.current.style.setProperty("--my", `${y.toFixed(2)}%`);
    }
    onPointerMove?.(e);
  };

  const baseClass = disableSpotlight
    ? ""
    : variant === "dark"
    ? "motion-card-dark"
    : "motion-card";

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`${baseClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
