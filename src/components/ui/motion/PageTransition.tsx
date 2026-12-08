"use client";

import * as React from "react";
import { motion } from "framer-motion";

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  transitionKey?: string | number;
}

export function PageTransition({
  children,
  className = "",
  transitionKey,
}: PageTransitionProps) {
  return (
    <motion.div
      key={transitionKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
