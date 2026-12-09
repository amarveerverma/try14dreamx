"use client";

import * as React from "react";
import {
  Ticket,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";

interface PromoCouponRow {
  id: string;
  code: string;
  title: string;
  discount_type: "flat_paise" | "percent_capped";
  discount_value: number;
  max_discount_paise: number | null;
  min_order_paise: number;
  eligible_services: string[];
  max_uses_total: number | null;
  current_uses: number;
  max_uses_per_user: number;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
}

export function AdminCouponsClient() {
  const [coupons, setCoupons] = React.useState<PromoCouponRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = React.useState<string | null>(null);

  // Form states
  const [code, setCode] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [discountType, setDiscountType] = React.useState<"flat_paise" | "percent_capped">(
    "flat_paise"
  );
  const [discountInput, setDiscountInput] = React.useState("75"); // ₹ for flat, % for percent
  const [maxDiscountInr, setMaxDiscountInr] = React.useState("150");
  const [minOrderInr, setMinOrderInr] = React.useState("499");
  const [maxUsesTotal, setMaxUsesTotal] = React.useState("");
  const [maxUsesPerUser, setMaxUsesPerUser] = React.useState("1");
  const [validUntil, setValidUntil] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const loadCoupons = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to load promo coupons.");
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load promo coupons.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBannerMsg(null);
    setSubmitting(true);
    try {
      const discountValue =
        discountType === "flat_paise"
          ? Math.round(Number(discountInput || 0) * 100)
          : Math.round(Number(discountInput || 0));

      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          title,
          discountType,
          discountValue,
          maxDiscountPaise:
            discountType === "percent_capped" && maxDiscountInr
              ? Math.round(Number(maxDiscountInr) * 100)
              : null,
          minOrderPaise: Math.max(49900, Math.round(Number(minOrderInr || 499) * 100)),
          maxUsesTotal: maxUsesTotal ? Number(maxUsesTotal) : null,
          maxUsesPerUser: Math.max(1, Number(maxUsesPerUser || 1)),
          validUntil: validUntil || null,
          eligibleServices: ["ALL"],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to create coupon.");
      setBannerMsg(`Created coupon ${json.coupon?.code || code.toUpperCase()} cleanly.`);
      setCode("");
      setTitle("");
      await loadCoupons();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create coupon.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (coupon: PromoCouponRow) => {
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: coupon.id, isActive: !coupon.is_active }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not update coupon status.");
      setBannerMsg(
        `Coupon ${coupon.code} ${!coupon.is_active ? "activated" : "paused"} in checkout.`
      );
      await loadCoupons();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle coupon.");
    }
  };

  const activeCount = coupons.filter((c) => c.is_active).length;
  const totalRedemptions = coupons.reduce((sum, c) => sum + Number(c.current_uses || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <MotionCard className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6366F1]">
            <Ticket className="w-3.5 h-3.5" />
            <span>Growth Campaigns &amp; Margin Guardrails</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight mt-1 text-[#0F172A]">
            Promo Coupons &amp; Growth Campaigns Desk
          </h1>
          <p className="text-xs text-[#475569] mt-1 max-w-3xl">
            Enforces PRD §7.3 single-best-discount protection (no stacking with Pro/Elite/Referral Welcome discounts), ₹499 minimum order, and 30% / ₹300 margin caps. Mentors always retain 80% of listed price.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCoupons()}
          className="tactile tactile-target inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] hover:bg-white text-xs font-bold cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </MotionCard>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MotionCard className="p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            Total Campaigns
          </span>
          <div className="mt-2 text-2xl font-extrabold font-mono text-[#0F172A]">
            <AnimatedNumber value={coupons.length} />
          </div>
        </MotionCard>
        <MotionCard className="p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            Active Coupons
          </span>
          <div className="mt-2 text-2xl font-extrabold font-mono text-[#0F172A]">
            <AnimatedNumber value={activeCount} />
          </div>
        </MotionCard>
        <MotionCard className="p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6366F1]">
            Verified Redemptions
          </span>
          <div className="mt-2 text-2xl font-extrabold font-mono text-[#0F172A]">
            <AnimatedNumber value={totalRedemptions} />
          </div>
        </MotionCard>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Create Coupon + Live Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create Form */}
        <MotionCard className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#6366F1]" />
              <span>Create Promo Coupon</span>
            </h2>
            <span className="text-[10px] font-mono bg-[#EEF2FF] text-[#4F46E5] px-2 py-0.5 rounded font-bold">
              Max ₹300 / 30%
            </span>
          </div>

          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Coupon Code</label>
              <input
                required
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="LAUNCH75"
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono font-bold uppercase text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Campaign Title</label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Campus Launch Welcome Offer"
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 text-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Type</label>
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as "flat_paise" | "percent_capped")
                  }
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-[#0F172A]"
                >
                  <option value="flat_paise">Flat INR (₹)</option>
                  <option value="percent_capped">% Capped</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  {discountType === "flat_paise" ? "Discount (₹)" : "Discount (%)"}
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  max={discountType === "flat_paise" ? 300 : 30}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
            </div>

            {discountType === "percent_capped" && (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Max Discount Cap (₹, max 300)
                </label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={maxDiscountInr}
                  onChange={(e) => setMaxDiscountInr(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Min Order (₹)</label>
                <input
                  type="number"
                  min={499}
                  value={minOrderInr}
                  onChange={(e) => setMinOrderInr(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Uses / User</label>
                <input
                  type="number"
                  min={1}
                  value={maxUsesPerUser}
                  onChange={(e) => setMaxUsesPerUser(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Total Cap (opt)</label>
                <input
                  type="number"
                  min={1}
                  value={maxUsesTotal}
                  onChange={(e) => setMaxUsesTotal(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Expires (opt)</label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-2.5 py-2 font-mono text-[#0F172A]"
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#EEF2FF]/70 border border-[#E6E4FE] p-2.5 text-[11px] text-[#475569] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
              <span>Discount compares against Pro/Elite/Referral Welcome and applies only the single highest benefit.</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="tactile tactile-target w-full rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] py-2.5 text-xs font-bold text-white shadow-sm shadow-[#6366F1]/25 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Creating..." : "Publish Promo Coupon"}
            </button>
          </form>
        </MotionCard>

        {/* Coupons List */}
        <MotionCard className="lg:col-span-8 p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Active &amp; Historical Campaigns</h2>

          {coupons.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#475569] border border-dashed border-[#E2E8F0] rounded-xl">
              No promo coupons created yet. Use the form on the left to launch a campaign.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F9F9FB] text-[#475569] font-mono text-[10px] uppercase">
                  <tr>
                    <th className="p-2.5">Code &amp; Title</th>
                    <th className="p-2.5">Benefit</th>
                    <th className="p-2.5">Min Order</th>
                    <th className="p-2.5">Usage</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-[#6366F1]/[0.04] transition-colors">
                      <td className="p-2.5">
                        <div className="font-mono font-bold text-[#0F172A]">{c.code}</div>
                        <div className="text-[11px] text-[#475569]">{c.title}</div>
                      </td>
                      <td className="p-2.5 font-mono font-semibold text-[#4F46E5]">
                        {c.discount_type === "flat_paise"
                          ? `₹${Math.round(c.discount_value / 100)} off`
                          : `${c.discount_value}% (max ₹${Math.round(
                              (c.max_discount_paise || 30000) / 100
                            )})`}
                      </td>
                      <td className="p-2.5 font-mono">
                        ₹{Math.round(c.min_order_paise / 100)}+
                      </td>
                      <td className="p-2.5 font-mono">
                        {c.current_uses} / {c.max_uses_total ?? "∞"}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.is_active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                          }`}
                        >
                          {c.is_active ? "Active" : "Paused"}
                        </span>
                      </td>
                      <td className="p-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(c)}
                          className="tactile inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F9F9FB] cursor-pointer"
                        >
                          {c.is_active ? (
                            <>
                              <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                              Pause
                            </>
                          ) : (
                            <>
                              <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                              Resume
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </MotionCard>
      </div>
    </div>
  );
}
