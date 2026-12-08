"use client";

import * as React from "react";

export interface ShimmerSkeletonProps {
  className?: string;
}

export function ShimmerSkeleton({ className = "h-4 w-full rounded-lg" }: ShimmerSkeletonProps) {
  return <div aria-hidden="true" className={`shimmer-surface ${className}`.trim()} />;
}

export function ShimmerCardSkeleton() {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <ShimmerSkeleton className="h-5 w-28 rounded-full" />
        <ShimmerSkeleton className="h-5 w-16 rounded-full" />
      </div>
      <ShimmerSkeleton className="h-6 w-3/4 rounded-lg" />
      <ShimmerSkeleton className="h-4 w-full rounded-lg" />
      <ShimmerSkeleton className="h-4 w-2/3 rounded-lg" />
    </div>
  );
}
