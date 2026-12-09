"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Search, Sparkles, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { openCommandPalette } from "@/components/ui/motion/CommandPalette";

export function Header() {
  const [mounted, setMounted] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const pathname = usePathname();
  const { user, role, isLoading } = useAuth();

  React.useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/verify-email" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";
  const isAdminPage = pathname?.startsWith("/admin");
  const isMentorPage = pathname?.startsWith("/mentor");
  const isDashboardPage = pathname?.startsWith("/dashboard");
  const isOnboardingPage =
    pathname === "/dashboard/onboarding" || pathname === "/mentor/onboarding";

  // Hide the global consumer header on dedicated auth, admin, and full-screen portal consoles
  if (isAuthPage || isAdminPage || isOnboardingPage || isMentorPage || isDashboardPage) {
    return null;
  }

  const navLinks = [
    { name: "How It Works", href: pathname === "/" ? "#how-it-works" : "/how-it-works" },
    { name: "Services", href: "/services" },
    { name: "Mentors", href: "/mentors" },
    { name: "Become a Mentor", href: "/become-a-mentor" },
    { name: "Membership", href: "/membership" },
  ];

  const dashboardRoute =
    role === "admin" ? "/admin" : role === "mentor" ? "/mentor" : "/dashboard";
  const userInitials =
    (user?.name || "Account")
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "DX";

  const dashboardLabel =
    role === "mentor"
      ? "Mentor Console"
      : role === "admin"
      ? "Admin Console"
      : "Dashboard";

  return (
    <>
      <header className="fixed top-0 left-0 right-0 w-full z-50 px-3 sm:px-6 pt-3 pointer-events-none">
        <div
          className={`pointer-events-auto max-w-7xl mx-auto h-14 sm:h-16 px-3.5 sm:px-5 rounded-2xl border transition-all duration-200 flex items-center justify-between gap-3 ${
            scrolled
              ? "bg-white/90 backdrop-blur-xl border-[#E2E8F0] shadow-[0_12px_30px_-10px_rgba(15,23,42,0.12)]"
              : "bg-white/75 backdrop-blur-lg border-[#E2E8F0]/80 shadow-[0_4px_20px_-8px_rgba(15,23,42,0.06)]"
          }`}
        >
          {/* Brand Logo */}
          <Link href="/" className="tactile flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-extrabold text-sm shadow-[0_2px_8px_rgba(99,102,241,0.35)]">
              D
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-sm sm:text-base text-[#0F172A] tracking-tight leading-none">
                Dream<span className="text-[#6366F1]">X</span>
              </span>
              <span className="text-[9px] text-[#475569] tracking-wider uppercase font-semibold mt-0.5">
                Career Acceleration
              </span>
            </div>
          </Link>

          {/* Floating Pill Navigation */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F9F9FB]/90 p-1"
            aria-label="Main Navigation"
          >
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`tactile px-3.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap ${
                    isActive
                      ? "bg-white text-[#0F172A] font-bold shadow-xs border border-[#E2E8F0]"
                      : "text-[#475569] hover:text-[#0F172A] hover:bg-white/70 font-medium"
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Open Quick Navigation Command Palette"
              className="tactile hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] hover:bg-[#EEF2FF] hover:border-[#6366F1]/30 px-2.5 py-1.5 text-xs text-[#475569] hover:text-[#4F46E5] cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline font-medium">Quick Jump</span>
              <kbd className="font-mono text-[10px] font-semibold bg-white border border-[#E2E8F0] rounded px-1.5 py-0.5 text-[#0F172A]">
                ⌘K
              </kbd>
            </button>

            {!mounted || isLoading ? (
              <div className="w-8 h-8 rounded-full shimmer-surface" />
            ) : user ? (
              <Link
                href={dashboardRoute}
                aria-label="Open Profile Dashboard"
                title={dashboardLabel}
                className="tactile inline-flex items-center gap-2 rounded-xl bg-[#EEF2FF] border border-[#6366F1]/25 pl-1.5 pr-3 py-1 text-xs font-bold text-[#4F46E5] hover:bg-[#E6E4FE]"
              >
                <span className="w-7 h-7 rounded-lg bg-[#6366F1] text-white flex items-center justify-center font-bold text-[11px] overflow-hidden">
                  {user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatar}
                      alt={user.name || "Profile"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    userInitials
                  )}
                </span>
                <span className="hidden sm:inline">{dashboardLabel}</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="tactile hidden md:inline-flex text-xs font-semibold text-[#475569] hover:text-[#0F172A] px-2.5 py-2 rounded-xl hover:bg-[#F9F9FB]"
                >
                  Sign In
                </Link>

                <Link
                  href="/mentor/login"
                  className="tactile hidden xl:inline-flex text-xs font-semibold text-[#6366F1] hover:text-[#4F46E5] px-2.5 py-2 rounded-xl hover:bg-[#EEF2FF]"
                >
                  Mentor Login
                </Link>

                <Link
                  href="/signup"
                  className="tactile inline-flex items-center justify-center gap-1.5 bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold px-3.5 sm:px-4 py-2 rounded-xl shadow-[0_2px_10px_-2px_rgba(99,102,241,0.5)] whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Get Started Free</span>
                </Link>
              </>
            )}

            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="tactile lg:hidden p-2 rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-[#F9F9FB] cursor-pointer"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Smooth Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <div
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative ml-auto w-full max-w-xs bg-white h-full shadow-2xl p-6 flex flex-col justify-between z-50 overflow-y-auto border-l border-[#E2E8F0]"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center font-extrabold text-sm">
                      D
                    </div>
                    <span className="font-extrabold text-base text-[#0F172A]">
                      Dream<span className="text-[#6366F1]">X</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-xl text-[#475569] hover:bg-[#F9F9FB] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openCommandPalette();
                  }}
                  className="tactile w-full flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] px-3.5 py-2.5 text-xs font-semibold text-[#475569]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-[#6366F1]" />
                    Quick Jump Search
                  </span>
                  <kbd className="font-mono text-[10px] bg-white border border-[#E2E8F0] rounded px-1.5 py-0.5">
                    ⌘K
                  </kbd>
                </button>

                <nav className="flex flex-col space-y-1">
                  {navLinks.map((link) => (
                    <Link
                      key={link.name}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="tactile px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#0F172A] hover:bg-[#EEF2FF] hover:text-[#4F46E5] transition-colors"
                    >
                      {link.name}
                    </Link>
                  ))}
                </nav>
              </div>

              {!isLoading && !user && (
                <div className="pt-6 border-t border-[#E2E8F0] space-y-2.5">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="tactile tactile-target w-full flex items-center justify-center py-2.5 text-xs font-bold text-[#0F172A] bg-[#F9F9FB] border border-[#E2E8F0] rounded-xl"
                  >
                    Candidate Sign In
                  </Link>
                  <Link
                    href="/mentor/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="tactile tactile-target w-full flex items-center justify-center py-2.5 text-xs font-bold text-[#6366F1] bg-[#EEF2FF] rounded-xl"
                  >
                    Mentor Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="tactile tactile-target w-full flex items-center justify-center py-2.5 text-xs font-bold text-white bg-[#6366F1] hover:bg-[#4F46E5] rounded-xl shadow-xs"
                  >
                    Get Started Free
                  </Link>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spacer for fixed floating navbar */}
      <div className="h-[76px] sm:h-[84px] shrink-0" aria-hidden="true" />
    </>
  );
}
