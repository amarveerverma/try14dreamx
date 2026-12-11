"use client";

import * as React from "react";
import { Agentation } from "agentation";

export function AgentationToolbar() {
  const endpoint = process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT?.trim() || undefined;

  return (
    <Agentation
      appName="DreamX"
      endpoint={endpoint}
    />
  );
}
