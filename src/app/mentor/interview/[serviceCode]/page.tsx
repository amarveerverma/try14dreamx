import * as React from "react";
import { ServiceInterviewClient } from "./ServiceInterviewClient";
import type { ServiceCode } from "@/lib/supabase/types";

export function generateStaticParams() {
  return [
    { serviceCode: "A01" },
    { serviceCode: "A02" },
    { serviceCode: "A03" },
    { serviceCode: "A04" },
    { serviceCode: "S01" },
    { serviceCode: "S02" },
    { serviceCode: "S03" },
    { serviceCode: "S04" },
    { serviceCode: "S05" },
    { serviceCode: "S06" },
    { serviceCode: "S07" },
    { serviceCode: "S08" },
    { serviceCode: "S09" },
    { serviceCode: "S10" },
  ];
}

export default async function ServiceInterviewPage({
  params,
}: {
  params: Promise<{ serviceCode: string }>;
}) {
  const { serviceCode } = await params;
  const normalizedCode = (serviceCode?.toUpperCase() || "S01") as ServiceCode;

  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-4">
          <div className="w-8 h-8 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-semibold text-[#66666f] font-mono">
            Loading Assessment Scenario...
          </span>
        </div>
      }
    >
      <ServiceInterviewClient serviceCode={normalizedCode} />
    </React.Suspense>
  );
}
