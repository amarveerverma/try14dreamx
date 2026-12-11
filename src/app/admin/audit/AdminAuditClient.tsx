"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Search, RefreshCw, ShieldAlert } from "lucide-react";
import { MotionCard } from "@/components/ui/motion";
import { useAuth } from "@/lib/auth-context";

interface AuditLogRow {
  id: string;
  created_at: string;
  actor_role?: string;
  action?: string;
  target_type?: string;
  target_id?: string | null;
  reason_code?: string | null;
  metadata?: Record<string, unknown> | null;
}

export function AdminAuditClient() {
  const { user } = useAuth();
  const [logs, setLogs] = React.useState<AuditLogRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState("");

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      const adminId = user?.id || "00000000-0000-0000-0000-000000000001";
      const res = await fetch(`/api/admin/audit-logs?adminId=${encodeURIComponent(adminId)}&limit=60`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        const rows = Array.isArray(json) ? json : Array.isArray(json?.logs) ? json.logs : [];
        setLogs(rows);
      } else {
        const ovRes = await fetch("/api/admin/overview", { cache: "no-store" });
        const ov = await ovRes.json().catch(() => ({}));
        if (Array.isArray(ov?.auditLogs)) setLogs(ov.auditLogs);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((l) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      String(l.action || "").toLowerCase().includes(q) ||
      String(l.actor_role || "").toLowerCase().includes(q) ||
      String(l.target_type || "").toLowerCase().includes(q) ||
      String(l.reason_code || "").toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const csv =
      "Timestamp,ActorRole,Action,TargetType,TargetId,ReasonCode\n" +
      filtered
        .map(
          (l) =>
            `"${l.created_at}","${l.actor_role || "admin"}","${l.action || ""}","${l.target_type || ""}","${l.target_id || ""}","${l.reason_code || ""}"`
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dreamx_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-7xl mx-auto">
      {/* Dark Plum 15 AI Governance Banner */}
      <div className="rounded-2xl bg-[#1E1B2E] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-full bg-[#3B223C] px-3 py-1 text-[10px] font-bold text-[#F472B6] uppercase">
            15 AI Governance Rules
          </span>
          <span>
            AI never issues final Hire/No-Hire verdicts or auto-suspends mentors. Sensitive reviews require written human admin rationale.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/trust-ai"
            className="tactile rounded-xl border border-[#473E66] bg-[#2B273E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#36304E] inline-flex items-center gap-1.5"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[#F472B6]" />
            Open AI Trust Desk
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="tactile rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] px-3.5 py-1.5 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="h-4 w-4 text-[#9488A6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search audit trail across actor, action, target, or reason code..."
            className="w-full rounded-xl border border-[#F5DCE8] bg-white pl-9 pr-3 py-2 text-xs text-[#1E1B2E] focus:outline-none focus:border-[#EC4899]"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#F5DCE8] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B2E] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Ledger
        </button>
      </div>

      {/* Immutable Audit Table */}
      <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FFF1F7] text-[10px] font-bold uppercase tracking-wider text-[#9488A6]">
                <th className="py-3 px-4">Timestamp (IST)</th>
                <th className="py-3 px-4">Actor Role</th>
                <th className="py-3 px-4">Action &amp; Entity ID</th>
                <th className="py-3 px-4">Detail / Diff (Zero Secrets)</th>
                <th className="py-3 px-4">Reason Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5DCE8]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#9488A6]">
                    Loading immutable audit logs...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#9488A6]">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-[#FFF7FA] transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#5B536E] whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      IST
                    </td>
                    <td className="py-3 px-4">
                      <span className="rounded-full border border-[#F5DCE8] bg-[#FFF7FA] px-2.5 py-0.5 text-[10px] font-bold text-[#1E1B2E]">
                        {l.actor_role || "admin"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[11px] text-[#1E1B2E]">
                      {l.action} · {l.target_type}
                    </td>
                    <td className="py-3 px-4 text-[#5B536E] max-w-xs truncate">
                      {l.target_id ? `Target ${l.target_id.slice(0, 14)}` : "System-level operation"}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[11px] text-[#9333EA]">
                      {l.reason_code || "AUDIT_RECORDED"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </MotionCard>
    </div>
  );
}
