"use client";

import * as React from "react";
import { useMotionValue, useSpring } from "framer-motion";

export interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  indianFormat?: boolean;
  className?: string;
}

export function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  indianFormat = true,
  className = "",
}: AnimatedNumberProps) {
  const safeValue = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const formatDisplay = React.useCallback(
    (num: number) => {
      const safeNum = typeof num === "number" && Number.isFinite(num) ? num : 0;
      const rounded =
        decimals > 0
          ? Number(safeNum.toFixed(decimals))
          : Math.round(safeNum);
      const formatted = indianFormat
        ? rounded.toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : rounded.toFixed(decimals);
      return `${prefix}${formatted}${suffix}`;
    },
    [prefix, suffix, decimals, indianFormat]
  );

  const motionVal = useMotionValue(safeValue);
  const spring = useSpring(motionVal, {
    stiffness: 180,
    damping: 26,
    mass: 0.8,
  });
  const [display, setDisplay] = React.useState<string>(() =>
    formatDisplay(safeValue)
  );

  React.useEffect(() => {
    motionVal.set(safeValue);
  }, [safeValue, motionVal]);

  React.useEffect(() => {
    const unsub = spring.on("change", (latest) => {
      setDisplay(formatDisplay(latest));
    });
    return () => unsub();
  }, [spring, formatDisplay]);

  return <span className={`tnum ${className}`.trim()}>{display}</span>;
}
