"use client";

import * as React from "react";
import { RefreshCw, X, Sparkles } from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

interface ServiceRow {
  code: string;
  title: string;
  duration_minutes: number;
  list_paise: number;
  is_active: boolean;
  booking_mode?: string;
}

const PLAN_CARDS = [
  {
    name: "Free Tier",
    price: "₹0 / mo",
    sub: "0% discount · Standard 8D readiness",
    badge: "Active",
    badgeClass: "bg-zinc-100 text-[#5B536E]",
  },
  {
    name: "Pro Cohort",
    price: "₹199 / mo",
    sub: "5% off · ₹1,788/yr upfront",
    badge: "Active",
    badgeClass: "bg-[#FCE7F3] text-[#DB2777]",
  },
  {
    name: "Elite Cohort",
    price: "₹399 / mo",
    sub: "10% off · ₹4,188/yr upfront",
    badge: "Active",
    badgeClass: "bg-[#F3E8FF] text-[#9333EA]",
  },
  {
    name: "3-Service Bundle",
    price: "5% Off",
    sub: "No-Stacking: single best discount",
    badge: "PRD §7.3",
    badgeClass: "bg-emerald-50 text-[#059669]",
  },
];

export function AdminServicesClient() {
  const [services, setServices] = React.useState<ServiceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<ServiceRow | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editInr, setEditInr] = React.useState("");
  const [editDuration, setEditDuration] = React.useState("");
  const [editActive, setEditActive] = React.useState(true);
  const [editReason, setEditReason] = React.useState("CATALOGUE_CMS_PRICE_ADJUSTMENT");
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const loadServices = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/services", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.services)) {
        setServices(json.services);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const listPaise = Math.max(0, Math.round(Number(editInr || 0) * 100));
      const res = await fetch("/api/admin/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: editing.code,
          title: editTitle.trim(),
          listPaise,
          durationMinutes: Number(editDuration || 0),
          isActive: editActive,
          reason: editReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast(json.error || "Failed to update service.");
        return;
      }
      setToast(`Updated ${editing.code} (${listPaise} paise) & appended audit_logs.`);
      setEditing(null);
      await loadServices();
    } finally {
      setSaving(false);
      window.setTimeout(() => setToast(null), 4000);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-7xl mx-auto">
      {/* 4 Plan Strip Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLAN_CARDS.map((p) => (
          <MotionCard
            key={p.name}
            className="rounded-2xl bg-white border border-[#F5DCE8] p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1B2E]">{p.name}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${p.badgeClass}`}>
                {p.badge}
              </span>
            </div>
            <p className="text-xl font-extrabold font-mono text-[#DB2777]">{p.price}</p>
            <p className="text-[11px] text-[#5B536E]">{p.sub}</p>
          </MotionCard>
        ))}
      </div>

      {/* Catalogue Table */}
      <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F5DCE8] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#1E1B2E]">
              Live Service Catalogue ({services.length} SKUs)
            </h2>
            <p className="text-[11px] text-[#5B536E]">
              S01–S10 Live Mentorship · A01–A04 Async Roast &amp; Fix · V01 7-Day Fix Verification
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadServices()}
            className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FFF1F7] text-[10px] font-bold uppercase tracking-wider text-[#9488A6]">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Service Title</th>
                <th className="py-3 px-4">Duration / Format</th>
                <th className="py-3 px-4">List INR / Paise</th>
                <th className="py-3 px-4">80/20 Payout Split</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">CMS Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5DCE8]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#9488A6]">
                    Loading canonical services table...
                  </td>
                </tr>
              ) : (
                services.map((s) => {
                  const inr = Math.round(s.list_paise / 100);
                  const mentorInr = Math.round(inr * 0.8);
                  const platInr = inr - mentorInr;
                  return (
                    <tr key={s.code} className="hover:bg-[#FFF7FA] transition-colors">
                      <td className="py-3 px-4">
                        <span className="rounded-full border border-[#FBCFE8] bg-[#FFF1F7] px-2.5 py-0.5 text-[11px] font-bold font-mono text-[#DB2777]">
                          {s.code}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-[#1E1B2E]">{s.title}</td>
                      <td className="py-3 px-4 text-[#5B536E]">
                        {s.duration_minutes > 0
                          ? `Live · ${s.duration_minutes} min`
                          : s.code.startsWith("A")
                          ? "Async · 48h SLA"
                          : "Follow-up · 7d Window"}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#1E1B2E]">
                        ₹{inr.toLocaleString("en-IN")} ({s.list_paise})
                      </td>
                      <td className="py-3 px-4 font-mono text-[#059669]">
                        ₹{mentorInr} / ₹{platInr}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            s.is_active
                              ? "bg-emerald-50 text-[#059669]"
                              : "bg-zinc-100 text-[#5B536E]"
                          }`}
                        >
                          {s.is_active ? "Published" : "Paused"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(s);
                            setEditTitle(s.title);
                            setEditInr(String(inr));
                            setEditDuration(String(s.duration_minutes));
                            setEditActive(s.is_active);
                          }}
                          className="tactile rounded-full border border-[#FBCFE8] bg-white hover:bg-[#FFF1F7] px-3 py-1 text-[11px] font-bold text-[#DB2777] cursor-pointer"
                        >
                          Edit SKU
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </MotionCard>

      {/* Slide-Over CMS Editor Drawer */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B2E]/35 backdrop-blur-xs flex justify-end"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-md h-full bg-white border-l border-[#FBCFE8] p-6 overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F5DCE8] pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-[#DB2777]">
                  CMS INSPECTOR · {editing.code}
                </span>
                <h3 className="text-base font-extrabold text-[#1E1B2E]">{editing.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-[#5B536E] hover:bg-[#FFF1F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#1E1B2E] mb-1">Service Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#F5DCE8] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E1B2E] mb-1">
                    List Price (₹ INR)
                  </label>
                  <input
                    type="number"
                    value={editInr}
                    onChange={(e) => setEditInr(e.target.value)}
                    className="w-full rounded-xl border border-[#F5DCE8] px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#1E1B2E] mb-1">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    className="w-full rounded-xl border border-[#F5DCE8] px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] px-3.5 py-2.5 cursor-pointer">
                <span className="font-bold text-[#1E1B2E]">Published / Active in Marketplace</span>
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="h-4 w-4 accent-[#EC4899]"
                />
              </label>

              <div>
                <label className="block font-bold text-[#1E1B2E] mb-1">
                  Audit Reason Code
                </label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full rounded-xl border border-[#F5DCE8] px-3 py-2 text-xs font-mono"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="tactile w-full rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] py-2.5 text-xs font-bold text-white shadow-pink-glow cursor-pointer"
              >
                {saving ? "Updating Catalogue..." : "Save Service SKU Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#1E1B2E] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-[#3B2F58]">
          <Sparkles className="h-4 w-4 text-[#F472B6]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
