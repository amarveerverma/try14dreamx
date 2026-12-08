"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  Command,
  Compass,
  CreditCard,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

interface PaletteItem {
  id: string;
  label: string;
  description: string;
  href: string;
  group: "Landing Sections" | "Marketplace" | "Portals & Account";
  keywords: string;
  icon: React.ReactNode;
}

const PALETTE_ITEMS: PaletteItem[] = [
  {
    id: "sec-hero",
    label: "Hero & 3-Stage AI Pipeline",
    description: "Interactive career goal pipeline and IST Smart Match preview",
    href: "/#hero-pipeline",
    group: "Landing Sections",
    keywords: "home hero goal pipeline smart match ist",
    icon: <Sparkles className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "sec-how",
    label: "How DreamX Works",
    description: "Interactive browser workspace & synchronized 3-step AI engine",
    href: "/#how-it-works",
    group: "Landing Sections",
    keywords: "how it works walkthrough demo steps",
    icon: <Compass className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "sec-bento",
    label: "6-Card Platform Capabilities",
    description: "Resume X-Ray, 8-Dim Readiness Score, 10-Step Mentor Vetting",
    href: "/#what-dreamx-does",
    group: "Landing Sections",
    keywords: "bento features resume x-ray score accreditation",
    icon: <LayoutDashboard className="w-4 h-4 text-[#8B5CF6]" />,
  },
  {
    id: "sec-studio",
    label: "Interactive Career Studio",
    description: "Calculate readiness live with verified mentors and IST slots",
    href: "/#career-studio",
    group: "Landing Sections",
    keywords: "studio sliders budget calculator readiness",
    icon: <Award className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "sec-pulse",
    label: "Live Mentorship Pulse",
    description: "Real-time AI matching feed and signal telemetry",
    href: "/#live-pulse",
    group: "Landing Sections",
    keywords: "pulse signal live feed matches",
    icon: <Sparkles className="w-4 h-4 text-[#10B981]" />,
  },
  {
    id: "sec-calendar",
    label: "Weekly IST Session Calendar",
    description: "Interactive Mon–Sun IST schedule and session status filter",
    href: "/#ist-calendar",
    group: "Landing Sections",
    keywords: "calendar schedule ist mon sun weekly",
    icon: <Calendar className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "sec-pricing",
    label: "INR Membership Pricing",
    description: "Free ₹0, Pro ₹149, Elite ₹299 with Razorpay checkout",
    href: "/#pricing",
    group: "Landing Sections",
    keywords: "pricing inr free pro elite razorpay",
    icon: <CreditCard className="w-4 h-4 text-[#8B5CF6]" />,
  },
  {
    id: "mkt-services",
    label: "Browse Career Services (S01–S10)",
    description: "Resume Review ₹499, LinkedIn, DSA Mock, System Design & more",
    href: "/services",
    group: "Marketplace",
    keywords: "services catalog resume mock interview",
    icon: <Briefcase className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "mkt-mentors",
    label: "Verified Mentors Directory",
    description: "Book accredited practitioners directly with live IST availability",
    href: "/mentors",
    group: "Marketplace",
    keywords: "mentors directory book direct verified",
    icon: <UserCheck className="w-4 h-4 text-[#10B981]" />,
  },
  {
    id: "mkt-membership",
    label: "DreamX Membership Plans",
    description: "Compare Free, Pro, and Elite benefits & Razorpay subscriptions",
    href: "/membership",
    group: "Marketplace",
    keywords: "membership subscription plans discounts",
    icon: <CreditCard className="w-4 h-4 text-[#8B5CF6]" />,
  },
  {
    id: "mkt-become-mentor",
    label: "Become an Accredited Mentor",
    description: "Earn 80% net payout via 10-step pedigree & rubric vetting",
    href: "/become-a-mentor",
    group: "Marketplace",
    keywords: "become mentor earn apply accreditation",
    icon: <Award className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "prt-student",
    label: "Candidate Portal & Bookings",
    description: "Manage sessions, readiness score, action tasks & deliverables",
    href: "/dashboard",
    group: "Portals & Account",
    keywords: "student candidate dashboard bookings readiness",
    icon: <LayoutDashboard className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: "prt-mentor",
    label: "Mentor Workspace Console",
    description: "Smart Match dispatch offers, IST slots, earnings & reports",
    href: "/mentor",
    group: "Portals & Account",
    keywords: "mentor console dispatch availability earnings",
    icon: <Briefcase className="w-4 h-4 text-[#8B5CF6]" />,
  },
  {
    id: "prt-mentor-onb",
    label: "10-Step Mentor Accreditation",
    description: "Complete pedigree, work email OTP & qualification steps",
    href: "/mentor/onboarding",
    group: "Portals & Account",
    keywords: "onboarding accreditation verification steps",
    icon: <ShieldCheck className="w-4 h-4 text-[#10B981]" />,
  },
  {
    id: "prt-admin",
    label: "Admin Verification & Trust Console",
    description: "Verify mentors, disputes, advancement & launch gates",
    href: "/admin",
    group: "Portals & Account",
    keywords: "admin trust verification disputes",
    icon: <ShieldCheck className="w-4 h-4 text-[#0F172A]" />,
  },
  {
    id: "prt-login",
    label: "Candidate Sign In / Create Account",
    description: "Access your DreamX Career Acceleration workspace",
    href: "/login",
    group: "Portals & Account",
    keywords: "login signin signup auth",
    icon: <ArrowRight className="w-4 h-4 text-[#6366F1]" />,
  },
];

export function openCommandPalette() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("dreamx:open-command-palette"));
  }
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [selectedIdx, setSelectedIdx] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("dreamx:open-command-palette", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("dreamx:open-command-palette", onCustomOpen);
    };
  }, []);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PALETTE_ITEMS;
    return PALETTE_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  React.useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const navigateTo = (item: PaletteItem) => {
    setOpen(false);
    if (
      item.href.startsWith("/#") &&
      typeof window !== "undefined" &&
      window.location.pathname === "/"
    ) {
      const targetId = item.href.slice(2);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    router.push(item.href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) =>
        filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      navigateTo(filtered[selectedIdx]);
    }
  };

  const groups = ["Landing Sections", "Marketplace", "Portals & Account"] as const;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation command palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] bg-slate-950/45 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] overflow-hidden"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#6366F1] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to services, mentors, IST calendar, or dashboards..."
                className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick jump"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#475569]">
                  No routes match &ldquo;{query}&rdquo;. Try &ldquo;services&rdquo;, &ldquo;mentor&rdquo;, or &ldquo;pricing&rdquo;.
                </div>
              ) : (
                groups.map((grp) => {
                  const groupItems = filtered.filter((i) => i.group === grp);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={grp} className="space-y-1">
                      <div className="px-3 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {grp}
                      </div>
                      {groupItems.map((item) => {
                        const globalIdx = filtered.indexOf(item);
                        const isSelected = globalIdx === selectedIdx;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setSelectedIdx(globalIdx)}
                            onClick={() => navigateTo(item)}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-[#EEF2FF] text-[#0F172A]"
                                : "hover:bg-[#F9F9FB] text-[#0F172A]"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                                {item.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{item.label}</div>
                                <div className="text-[11px] text-[#475569] truncate">
                                  {item.description}
                                </div>
                              </div>
                            </div>
                            <ArrowRight
                              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                isSelected
                                  ? "text-[#6366F1] translate-x-0.5"
                                  : "text-slate-300"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F9F9FB] flex items-center justify-between text-[11px] text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Command className="w-3 h-3 text-[#6366F1]" />
                <span>Quick Navigation</span>
              </span>
              <div className="flex items-center gap-3 font-mono text-[10px]">
                <span>↑↓ select</span>
                <span>↵ open</span>
                <span>esc close</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
