"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { CursorEffects } from "./CursorEffects";
import { CommandPalette } from "./CommandPalette";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <CursorEffects />
      <React.Suspense fallback={null}>
        <CommandPalette />
      </React.Suspense>
      {children}
    </MotionConfig>
  );
}
