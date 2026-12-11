"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarClock,
  SlidersHorizontal,
  Ticket,
  IndianRupee,
  Award,
  Activity,
  ShieldAlert,
  FileCode2,
  CheckCircle2,
  LogOut,
  Lock,
  Menu,
  X,
  Plus,
  Search,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AdminCommandPalette } from "@/components/admin/AdminCommandPalette";

const ROUTE_META: Array<{ match: string; title: string; subtitle: string }> = [
  {
    match: "/admin/verification",
    title: "Mentors & 3-Check Trust Verification",
    subtitle: "Independent Identity, Experience & Service Approvals + AI Assessments (PRD §9)",
  },
  {
    match: "/admin/students",
    title: "Students & 8-Dimension Career Readiness",
    subtitle: "Candidate cohorts, 8D readiness progression & DPDP Privacy Controls (PRD §8, §18.3)",
  },
  {
    match: "/admin/bookings",
    title: "Bookings, Smart Match Waves & 48h SLA",
    subtitle: "Direct, Smart Match Waves, Pre-Session Brief Gates, Anonymous Mode & Async Roast SLA",
  },
  {
    match: "/admin/services",
    title: "Services, Plans & Bundles CMS",
    subtitle: "Official S01–S10 + Async A01–A04 + Fix Verification V01 Catalogue (80/20 Split)",
  },
  {
    match: "/admin/coupons",
    title: "Coupons & Referral Growth",
    subtitle: "Single-best non-stacking promo codes, welcome rewards & scratch campaigns (PRD §7.3)",
  },
  {
    match: "/admin/disputes",
    title: "Payments, Nodal Escrow & Disputes",
    subtitle: "Razorpay 80/20 Settlement Ledger, Refund Status Tracker & Audited Anonymous Unmask",
  },
  {
    match: "/admin/advancement",
    title: "Level-2 Advancement Desk",
    subtitle: "Review 25-session mentors applying for custom pricing and bespoke services (PRD §9.4)",
  },
  {
    match: "/admin/launch-gates",
    title: "APIs, Flags & Launch Gates",
    subtitle: "Provider adapters, webhook telemetry, Phase 1/2 feature flags & Validation Register (PRD §17, §24)",
  },
  {
    match: "/admin/trust-ai",
    title: "AI Trust Monitor & Performance Analyst",
    subtitle: "15 AI Governance Rules · Advisory communication & SLA moderation alerts",
  },
  {
    match: "/admin/audit",
    title: "Immutable Audit Logs",
    subtitle: "3-Yr Audit Retention · 8-Yr Statutory Payment Records · SHA-256 tamper-locked (PRD §15.2)",
  },
  {
    match: "/admin/pilot",
    title: "Pilot Acceptance Scorecard (P14)",
    subtitle: "Live unit economics, completion rates & cohort expansion signoff (PRD §22)",
  },
  {
    match: "/admin",
    title: "Mission Control",
    subtitle: "Real-time student, mentor, payment & backend operations · Asia/Kolkata (IST)",
  },
];

export default function AdminWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();
  const [currentTime, setCurrentTime] = React.useState<string>("");
  const [counts, setCounts] = React.useState<{
    verifications?: number;
    disputes?: number;
    bookings?: number;
    audits?: number;
  }>({});
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);

  const isAuthorizedAdmin = user?.role === "admin";

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (isAuthorizedAdmin) {
      fetch("/api/admin/overview")
        .then((r) => r.json())
        .then((d) => {
          if (d?.metrics?.queues) {
            setCounts({
              verifications: d.metrics.queues.pendingVerifications,
              disputes: d.metrics.queues.activeDisputes,
              bookings: d.metrics.bookings?.confirmed ?? 0,
              audits: Array.isArray(d.auditLogs) ? d.auditLogs.length : undefined,
            });
          }
        })
        .catch(() => {});
    }
  }, [pathname, isAuthorizedAdmin]);

  React.useEffect(() => {
    const updateTime = () => {
      setCurrentTime(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Asia/Kolkata",
          hour12: false,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  if (pathname === "/admin/login") {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-rose-grid text-[#1E1B2E]">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#A855F7] flex items-center justify-center mb-4 shadow-pink-glow animate-pulse">
          <Lock className="w-6 h-6 text-white" />
        </div>
        <p className="text-sm font-bold tracking-tight">
          Verifying Administrator Credentials...
        </p>
        <span className="text-xs text-[#5B536E] mt-1 font-mono">
          DreamX PRD §15 Statutory RBAC Guard · IST
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-rose-grid p-6 text-[#1E1B2E]">
        <div className="max-w-md w-full bg-white border border-[#F5DCE8] p-8 rounded-3xl shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#FFF1F7] border border-[#FBCFE8] flex items-center justify-center mx-auto text-[#EC4899]">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold tracking-tight">
              Admin Control Center Is Private
            </h1>
            <p className="text-xs text-[#5B536E] leading-relaxed">
              Restricted to accredited platform administrators. Sign in with your administrator credentials to access nodal escrow ledgers, verification queues, and launch gates.
            </p>
          </div>
          <Link
            href="/admin/login"
            className="tactile w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white text-xs font-bold shadow-pink-glow"
          >
            <Lock className="w-4 h-4" />
            <span>Sign In with Admin Account →</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-rose-grid p-6 text-[#1E1B2E]">
        <div className="max-w-md w-full bg-white border border-[#F5DCE8] p-8 rounded-3xl shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold tracking-tight">
              Restricted: Administrator Access Only
            </h1>
            <p className="text-xs text-[#5B536E] leading-relaxed">
              Your account (<span className="font-mono text-[#1E1B2E]">{user.email}</span>) has role{" "}
              <strong className="text-[#DB2777] uppercase">{user.role}</strong>. Only authorized DreamX admins can enter.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="tactile w-full inline-block py-3 px-4 rounded-xl bg-[#FFF1F7] border border-[#FBCFE8] text-[#DB2777] text-xs font-bold hover:bg-[#FCE7F3]"
          >
            ← Return to Candidate Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const navGroups = [
    {
      group: "OPERATIONS",
      items: [
        { name: "Mission Control", href: "/admin", icon: LayoutDashboard },
        {
          name: "Mentors & Trust",
          href: "/admin/verification",
          icon: Users,
          badge: counts.verifications ? String(counts.verifications) : undefined,
          badgeClass: "bg-[#FCE7F3] text-[#BE185D]",
        },
        { name: "Students & Readiness", href: "/admin/students", icon: GraduationCap },
        {
          name: "Bookings & Match",
          href: "/admin/bookings",
          icon: CalendarClock,
          badge: counts.bookings ? String(counts.bookings) : undefined,
          badgeClass: "bg-amber-100 text-amber-700",
        },
      ],
    },
    {
      group: "COMMERCE & CMS",
      items: [
        { name: "Services, Plans & Bundles", href: "/admin/services", icon: SlidersHorizontal },
        { name: "Coupons & Growth", href: "/admin/coupons", icon: Ticket },
        {
          name: "Payments & Disputes",
          href: "/admin/disputes",
          icon: IndianRupee,
          badge: counts.disputes ? String(counts.disputes) : undefined,
          badgeClass: "bg-red-100 text-red-700",
        },
        { name: "Level-2 Advancement", href: "/admin/advancement", icon: Award },
      ],
    },
    {
      group: "SYSTEM & BACKEND",
      items: [
        { name: "APIs, Flags & Gates", href: "/admin/launch-gates", icon: Activity },
        { name: "AI Trust & Quality", href: "/admin/trust-ai", icon: ShieldAlert },
        {
          name: "Audit Logs",
          href: "/admin/audit",
          icon: FileCode2,
          badge: counts.audits ? String(counts.audits) : undefined,
          badgeClass: "bg-[#F3F4F6] text-[#5B536E]",
        },
        { name: "Pilot Acceptance", href: "/admin/pilot", icon: CheckCircle2 },
      ],
    },
  ];

  const activeMeta =
    ROUTE_META.find((m) =>
      m.match === "/admin" ? pathname === "/admin" : pathname.startsWith(m.match)
    ) || ROUTE_META[ROUTE_META.length - 1];

  const sidebarInner = (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="space-y-5">
        {/* Brand Header (h-12) */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EC4899] to-[#A855F7] flex items-center justify-center text-white font-extrabold text-xs shadow-pink-glow">
              DX
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#1E1B2E] leading-tight">
                DreamX Admin
              </p>
              <p className="text-[10px] font-mono text-[#9488A6]">
                PRD V3.0 · IST · ₹ INR
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[#5B536E] hover:bg-[#FFF1F7]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-4" aria-label="Admin Navigation">
          {navGroups.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-2.5 text-[10px] font-bold tracking-wider uppercase text-[#9488A6]">
                {grp.group}
              </p>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`tactile flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-all ${
                      isActive
                        ? "bg-[#FFF1F7] text-[#DB2777] font-semibold"
                        : "text-[#5B536E] font-medium hover:bg-[#FFF7FA] hover:text-[#1E1B2E]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? "text-[#DB2777]" : "text-[#5B536E]"
                        }`}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${item.badgeClass}`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Status Card + Session */}
      <div className="space-y-2.5 pt-4">
        <div className="rounded-xl bg-[#FFF1F7] border border-[#FBCFE8] p-3 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-[#1E1B2E]">
              <span className="h-2 w-2 rounded-full bg-[#EC4899] animate-pulse" />
              Pilot Mode Active
            </span>
            <span className="font-mono text-[10px] text-[#9488A6]">V3.0</span>
          </div>
          <p className="text-[10px] text-[#5B536E] leading-relaxed">
            Phase 2 AI &amp; Paid Settlement gates controlled in Backend.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl border border-[#F5DCE8] bg-[#FFF7FA]">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#1E1B2E] truncate">
              {user.name || "Super Admin"}
            </p>
            <p className="text-[10px] font-mono text-[#9488A6] truncate">
              {currentTime ? `${currentTime} IST` : user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            title="Sign Out"
            className="tactile rounded-lg p-1.5 text-[#5B536E] hover:bg-rose-100 hover:text-[#BE185D] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="admin-editorial-pink flex min-h-screen w-full bg-rose-grid text-[#1E1B2E]">
        {/* Desktop Persistent Sidebar (w-64) */}
        <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#F5DCE8] sticky top-0 h-screen overflow-y-auto z-30">
          {sidebarInner}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-[#1E1B2E]/40 backdrop-blur-xs flex"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="w-68 max-w-[85vw] h-full bg-white border-r border-[#F5DCE8] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarInner}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
          {/* Sticky Glassmorphic Topbar (h-16) */}
          <header className="sticky top-0 z-20 min-h-16 bg-white/85 backdrop-blur-xl border-b border-[#F5DCE8] px-4 sm:px-7 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open admin menu"
                className="lg:hidden rounded-xl border border-[#F5DCE8] bg-white p-2 text-[#1E1B2E]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-[#1E1B2E] tracking-tight truncate">
                  {activeMeta.title}
                </h1>
                <p className="text-[11px] text-[#5B536E] truncate">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="tactile inline-flex items-center gap-2 rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] hover:bg-[#FFF1F7] px-3 py-1.5 text-xs font-medium text-[#5B536E] cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#EC4899]" />
                <span className="hidden sm:inline">Jump / Action</span>
                <kbd className="rounded-md border border-[#F5DCE8] bg-white px-1.5 py-0.5 text-[10px] font-mono text-[#9488A6]">
                  ⌘K
                </kbd>
              </button>

              <div className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[#F5DCE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B2E]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Super Admin</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9488A6]" />
              </div>

              <Link
                href="/admin/services?new=1"
                className="tactile inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] px-3.5 py-2 text-xs font-bold text-white shadow-pink-glow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Service</span>
              </Link>
            </div>
          </header>

          <main className="flex-1 min-w-0">{children}</main>
        </div>

        <AdminCommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      </div>
    </MotionConfig>
  );
}
