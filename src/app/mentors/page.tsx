"use client";

import * as React from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { CANONICAL_SERVICES } from "@/config/services";
import { PUBLIC_MENTOR_DISPLAY_RULES } from "@/config/advancement";
import type { ServiceCode } from "@/lib/supabase/types";
import {
  Search,
  ShieldCheck,
  Star,
  ArrowRight,
  Award,
  Loader2,
  Users,
} from "lucide-react";

interface PublicMentorCard {
  id: string;
  name: string;
  avatarUrl: string | null;
  employer: string;
  jobTitle: string;
  headline: string | null;
  bio: string | null;
  experienceYears: number;
  domains: string[];
  rating: number;
  reviewsCount: number;
  completedSessionsCount: number;
  slaComplianceRate: number;
  isAdvanced: boolean;
  approvedServiceCodes: ServiceCode[];
  customServiceCount: number;
  minPricePaise: number;
}

export default function MentorsDirectoryPage() {
  const supabase = React.useMemo(() => createClient(), []);
  const [loading, setLoading] = React.useState(true);
  const [mentors, setMentors] = React.useState<PublicMentorCard[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [serviceFilter, setServiceFilter] = React.useState<string>("ALL");

  React.useEffect(() => {
    let active = true;
    async function loadDirectory() {
      setLoading(true);
      try {
        const [
          { data: mpRows },
          { data: profileRows },
          { data: approvalRows },
          { data: slotRows },
          { data: pricingRows },
          { data: customSvcRows },
        ] = await Promise.all([
          supabase
            .from("mentor_profiles")
            .select("*")
            .eq("verification_status", "approved")
            .eq("account_status", "active")
            .eq("is_accepting_direct_bookings", true),
          supabase.from("profiles").select("id, full_name, avatar_url"),
          supabase
            .from("mentor_service_approvals")
            .select("mentor_id, service_code, status, active_for_bookings, direct_booking_enabled")
            .eq("status", "approved")
            .eq("active_for_bookings", true)
            .eq("direct_booking_enabled", true),
          supabase
            .from("mentor_availability_slots")
            .select("mentor_id")
            .eq("is_active", true),
          supabase
            .from("mentor_custom_pricing")
            .select("mentor_id, service_code, custom_price_paise")
            .eq("is_active", true),
          supabase
            .from("mentor_custom_services")
            .select("mentor_id, price_paise")
            .eq("is_active", true),
        ]);

        if (!active) return;

        const profileMap = new Map(
          (profileRows || []).map((p) => [p.id, p])
        );
        const slotMentors = new Set((slotRows || []).map((s) => s.mentor_id));

        const svcByMentor = new Map<string, ServiceCode[]>();
        (approvalRows || []).forEach((a) => {
          const list = svcByMentor.get(a.mentor_id) || [];
          list.push(a.service_code);
          svcByMentor.set(a.mentor_id, list);
        });

        const customPriceMap = new Map<string, Map<ServiceCode, number>>();
        (pricingRows || []).forEach((p) => {
          const m = customPriceMap.get(p.mentor_id) || new Map();
          m.set(p.service_code, p.custom_price_paise);
          customPriceMap.set(p.mentor_id, m);
        });

        const customServicesByMentor = new Map<string, number[]>();
        (customSvcRows || []).forEach((c) => {
          const list = customServicesByMentor.get(c.mentor_id) || [];
          list.push(c.price_paise);
          customServicesByMentor.set(c.mentor_id, list);
        });

        const cards: PublicMentorCard[] = [];

        for (const mp of mpRows || []) {
          const approvedCodes = svcByMentor.get(mp.id) || [];
          const hasSlot = slotMentors.has(mp.id);
          // Strict 4-pillar publication gate
          if (approvedCodes.length === 0 || !hasSlot) continue;

          const prof = profileMap.get(mp.id);
          const customPrices = customPriceMap.get(mp.id);
          const customSvcPrices = customServicesByMentor.get(mp.id) || [];

          const allPrices: number[] = approvedCodes.map((code) => {
            const override = customPrices?.get(code);
            return override ?? CANONICAL_SERVICES[code]?.listPricePaise ?? 99900;
          });
          allPrices.push(...customSvcPrices);

          cards.push({
            id: mp.id,
            name: prof?.full_name || "Accredited Mentor",
            avatarUrl: prof?.avatar_url || null,
            employer: mp.verified_company || mp.current_employer,
            jobTitle: mp.job_title,
            headline: mp.headline,
            bio: mp.bio,
            experienceYears: mp.years_of_experience,
            domains: mp.domains || [],
            rating: Number(mp.rating || 0),
            reviewsCount: Number(mp.reviews_count || 0),
            completedSessionsCount: Number(mp.completed_sessions_count || 0),
            slaComplianceRate: Number(mp.sla_compliance_rate || 100),
            isAdvanced:
              mp.advancement_status === "approved" ||
              mp.advancement_status === "partially_approved",
            approvedServiceCodes: approvedCodes,
            customServiceCount: customSvcPrices.length,
            minPricePaise: allPrices.length > 0 ? Math.min(...allPrices) : 49900,
          });
        }

        setMentors(cards);
      } catch (err) {
        console.error("Failed loading public mentor directory:", err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDirectory();
    return () => {
      active = false;
    };
  }, [supabase]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mentors.filter((m) => {
      if (
        serviceFilter !== "ALL" &&
        !m.approvedServiceCodes.includes(serviceFilter as ServiceCode)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.employer.toLowerCase().includes(q) ||
        m.jobTitle.toLowerCase().includes(q) ||
        m.domains.some((d) => d.toLowerCase().includes(q)) ||
        (m.headline || "").toLowerCase().includes(q)
      );
    });
  }, [mentors, searchQuery, serviceFilter]);

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 sm:p-9 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Mentor Marketplace</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Book Accredited Industry Mentors
            </h1>
            <p className="text-sm text-[#66666f]">
              Every mentor listed here has verified 5+ YoE corporate credentials, passed service-specific AI qualification, maintains active calendar availability, and delivers written rubrics within 48 hours.
            </p>
          </div>
          <Link
            href="/become-a-mentor"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be] transition-colors self-start"
          >
            <span>Become a Mentor</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#66666f] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by company (Google, Uber, Razorpay), role, or domain..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-[#e7e7eb] text-sm focus:outline-none focus:border-[#5145cd]"
            />
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-4 py-3 rounded-2xl bg-white border border-[#e7e7eb] text-xs font-bold text-[#171717]"
          >
            <option value="ALL">All Qualified Services</option>
            <option value="S01">S01 • Resume Review</option>
            <option value="S02">S02 • ATS Resume Optimization</option>
            <option value="S03">S03 • LinkedIn Profile Review</option>
            <option value="S05">S05 • Behavioral Mock Interview</option>
            <option value="S06">S06 • Technical Mock Interview</option>
            <option value="S09">S09 • Career Roadmap Session</option>
          </select>
        </div>

        {/* Directory Grid */}
        {loading ? (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-16 flex flex-col items-center justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#5145cd] mb-3" />
            <span className="text-xs font-mono text-[#66666f]">
              Loading live accredited mentors...
            </span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#e7e7eb] rounded-3xl p-12 text-center space-y-3 shadow-2xs">
            <Users className="w-10 h-10 text-[#66666f] mx-auto opacity-60" />
            <h2 className="text-lg font-extrabold">No Live Mentors Match This Filter Yet</h2>
            <p className="text-xs text-[#66666f] max-w-md mx-auto">
              Only mentors who have completed verification, passed service qualification, and published active availability slots appear in this live marketplace.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              {searchQuery || serviceFilter !== "ALL" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setServiceFilter("ALL");
                  }}
                  className="px-4 py-2 rounded-xl border border-[#e7e7eb] text-xs font-bold cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : null}
              <Link
                href="/become-a-mentor"
                className="px-4 py-2 rounded-xl bg-[#5145cd] text-white text-xs font-bold"
              >
                Apply as a Mentor
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((m) => {
              const showNumericRating =
                m.reviewsCount >=
                PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating;
              return (
                <Link
                  key={m.id}
                  href={`/mentors/${m.id}`}
                  className="group bg-white border border-[#e7e7eb] hover:border-[#5145cd]/50 rounded-3xl p-6 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-[#5145cd]/10 text-[#5145cd] font-extrabold text-base flex items-center justify-center shrink-0">
                          {m.name
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-extrabold text-base truncate group-hover:text-[#5145cd]">
                            {m.name}
                          </h2>
                          <p className="text-xs text-[#66666f] truncate">
                            {m.jobTitle} @ {m.employer}
                          </p>
                        </div>
                      </div>
                      {m.isAdvanced && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase inline-flex items-center gap-1 shrink-0">
                          <Award className="w-3 h-3" /> Level 2
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#16834a] font-bold">
                        <ShieldCheck className="w-3 h-3" /> Verified {m.experienceYears}+ YoE
                      </span>
                      {showNumericRating ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />{" "}
                          {m.rating.toFixed(1)} ({m.reviewsCount})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-[#fafafc] border border-[#e7e7eb] text-[#66666f] font-semibold">
                          New • Accredited
                        </span>
                      )}
                    </div>

                    {m.headline && (
                      <p className="text-xs text-[#171717] font-medium line-clamp-2">
                        {m.headline}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {m.approvedServiceCodes.map((code) => (
                        <span
                          key={code}
                          className="px-2 py-0.5 rounded bg-[#fafafc] border border-[#e7e7eb] font-mono text-[10px] font-bold text-[#5145cd]"
                        >
                          {code}
                        </span>
                      ))}
                      {m.customServiceCount > 0 && (
                        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-mono text-[10px] font-bold">
                          +{m.customServiceCount} Custom
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#e7e7eb] flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[11px] text-[#66666f] block">
                        Sessions from
                      </span>
                      <span className="font-extrabold text-sm text-[#171717]">
                        ₹{Math.round(m.minPricePaise / 100)}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-bold text-[#5145cd]">
                      View Profile &amp; Book <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
