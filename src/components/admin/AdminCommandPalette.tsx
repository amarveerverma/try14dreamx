"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, Plus, X } from "lucide-react";

const ADMIN_ROUTES = [
  { label: "Mission Control", sub: "KPIs, 7-day velocity chart & live movements", href: "/admin", tag: "Ops" },
  { label: "Mentors & Trust Verification", sub: "3-check verification & service approvals (PRD §9)", href: "/admin/verification", tag: "Trust" },
  { label: "Students & 8D Readiness", sub: "Cohorts, 8D scores & DPDP privacy consents", href: "/admin/students", tag: "Students" },
  { label: "Bookings & Smart Match Waves", sub: "Direct, Wave 2 30m escalation & 48h report SLA", href: "/admin/bookings", tag: "Bookings" },
  { label: "Services, Plans & Bundles CMS", sub: "S01–S10, A01–A04, V01 catalogue & paise pricing", href: "/admin/services", tag: "CMS" },
  { label: "Coupons & Growth Rewards", sub: "Launch promo codes & non-stacking rules", href: "/admin/coupons", tag: "Growth" },
  { label: "Payments, Nodal Escrow & Disputes", sub: "80/20 split, refund arbitration & audited unmask", href: "/admin/disputes", tag: "Finance" },
  { label: "APIs, Flags & Launch Gates", sub: "Backend health telemetry, webhooks & PRD V3.0 gates", href: "/admin/launch-gates", tag: "Backend" },
  { label: "AI Trust & Quality Analyst", sub: "15 AI Governance alerts & mentor coaching", href: "/admin/trust-ai", tag: "AI Guard" },
  { label: "Immutable Audit Logs", sub: "Read-only SHA-256 trail & CSV export", href: "/admin/audit", tag: "Audit" },
  { label: "Level-2 Advancement Desk", sub: "Custom mentor pricing & bespoke proposals", href: "/admin/advancement", tag: "Advance" },
  { label: "Pilot Acceptance Scorecard", sub: "Unit economics & cohort gate sign-off", href: "/admin/pilot", tag: "Pilot" },
];

export function AdminCommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  if (!open) return null;

  const filtered = ADMIN_ROUTES.filter(
    (r) =>
      !query.trim() ||
      r.label.toLowerCase().includes(query.toLowerCase()) ||
      r.sub.toLowerCase().includes(query.toLowerCase()) ||
      r.tag.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1E1B2E]/45 backdrop-blur-xs p-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-[#F5DCE8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#F5DCE8]">
          <Search className="h-4 w-4 text-[#EC4899]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to admin module or run quick action..."
            className="flex-1 bg-transparent text-sm text-[#1E1B2E] placeholder:text-[#9488A6] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#9488A6] hover:bg-[#FFF1F7] hover:text-[#DB2777]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push("/admin/services?new=1");
            }}
            className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left bg-[#FFF1F7] hover:bg-[#FCE7F3] text-[#DB2777] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-bold">
              <Plus className="h-4 w-4" />
              + Add New Career Service / Async SKU
            </span>
            <span className="text-[10px] font-mono uppercase">Quick Action</span>
          </button>

          {filtered.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => {
                onClose();
                router.push(item.href);
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#FFF7FA] transition-colors cursor-pointer group"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1E1B2E] group-hover:text-[#DB2777]">
                  {item.label}
                </p>
                <p className="text-[11px] text-[#5B536E] truncate">{item.sub}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="rounded-full bg-[#FAF5FF] border border-[#E9D5FF] px-2 py-0.5 text-[10px] font-bold text-[#9333EA]">
                  {item.tag}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#9488A6] group-hover:text-[#EC4899]" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
