"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { MotionCard, PageTransition } from "@/components/ui/motion";
import {
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Briefcase,
  Award,
  Clock,
  Eye,
  EyeOff,
} from "lucide-react";

function MentorLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/mentor";
  const reason = searchParams.get("reason") || searchParams.get("notice");

  const { user, signInWithEmail, signInWithGoogle, isLoading } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [oauthLoading, setOauthLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(() => {
    if (reason === "portal_mismatch" || reason === "candidates_restricted_from_mentor_portal") {
      return "Portal isolation enforced: Candidate accounts must sign in through the Student Login Portal (/login). Only accredited mentor accounts can sign in here.";
    }
    return null;
  });

  React.useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "mentor" || user.role === "admin") {
        if (!user.onboarding_completed) {
          router.replace("/mentor/onboarding");
        } else {
          router.replace(redirectUrl.startsWith("/mentor") ? redirectUrl : "/mentor");
        }
      } else if (user.role === "student") {
        setErrorMsg(
          "This session belongs to a Candidate/Student account. Please use /login or sign out first to access a Mentor account."
        );
      }
    }
  }, [user, isLoading, router, redirectUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Please enter your registered mentor email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithEmail(email.trim(), password, "mentor");
      if (res.error) {
        setErrorMsg(res.error);
        setSubmitting(false);
        return;
      }

      if (res.success) {
        if (!res.onboarding_completed) {
          router.replace("/mentor/onboarding");
        } else {
          router.replace(redirectUrl.startsWith("/mentor") ? redirectUrl : "/mentor");
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sign in.");
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setOauthLoading(true);
    try {
      await signInWithGoogle("mentor", "login");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Google sign in failed.");
      setOauthLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Informational Panel */}
        <div className="lg:col-span-6 space-y-6">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-[#5145cd] text-white flex items-center justify-center font-extrabold text-sm tracking-tight shadow-xs">
              DX
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-[#171717]">
                DreamX
              </span>
              <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#5145cd]/10 text-[#5145cd] uppercase tracking-wider">
                Mentor OS
              </span>
            </div>
          </Link>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171717] leading-tight">
              Mentor Console &amp; Delivery Portal
            </h1>
            <p className="text-sm sm:text-base text-[#66666f] leading-relaxed">
              Manage live candidate sessions, complete AI service qualification, publish 48-hour clinical deliverables, and track your 80% net escrow settlements.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div className="p-4 rounded-2xl bg-white border border-[#e7e7eb] shadow-2xs">
              <ShieldCheck className="w-5 h-5 text-[#16834a] mb-2" />
              <div className="text-xs font-bold text-[#171717]">Dual-Track Pedigree</div>
              <p className="text-[11px] text-[#66666f] mt-1">
                Verified corporate email or Trust Desk documentary accreditation.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#e7e7eb] shadow-2xs">
              <Briefcase className="w-5 h-5 text-[#5145cd] mb-2" />
              <div className="text-xs font-bold text-[#171717]">AI Service Qualification</div>
              <p className="text-[11px] text-[#66666f] mt-1">
                Service-specific evaluations across all 10 DreamX canonical services (S01–S10).
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#e7e7eb] shadow-2xs">
              <Clock className="w-5 h-5 text-[#5145cd] mb-2" />
              <div className="text-xs font-bold text-[#171717]">48-Hour SLA Escrow</div>
              <p className="text-[11px] text-[#66666f] mt-1">
                80% net payout anchored to list price — DreamX absorbs discounts.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#e7e7eb] shadow-2xs">
              <Award className="w-5 h-5 text-[#16834a] mb-2" />
              <div className="text-xs font-bold text-[#171717]">Earned Advancement</div>
              <p className="text-[11px] text-[#66666f] mt-1">
                Unlock custom rates &amp; bespoke services after 25 rated sessions.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#e7e7eb] text-xs text-[#66666f] flex items-center justify-between gap-3">
            <span>Looking for the Candidate / Student portal?</span>
            <Link href="/login" className="font-bold text-[#5145cd] hover:underline whitespace-nowrap">
              Student Login →
            </Link>
          </div>
        </div>

        {/* Right Clean White Login Card */}
        <PageTransition className="lg:col-span-6">
          <MotionCard className="bg-white border border-[#E2E8F0] rounded-3xl p-7 sm:p-9 shadow-sm">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5145cd]/10 text-[#5145cd] text-[11px] font-bold uppercase tracking-wider mb-3">
                <span>Mentor Authentication</span>
              </div>
              <h2 className="text-2xl font-extrabold text-[#171717] tracking-tight">
                Sign in to your Mentor Workspace
              </h2>
              <p className="text-xs text-[#66666f] mt-1">
                New mentor?{" "}
                <Link href="/signup?role=mentor" className="font-bold text-[#5145cd] hover:underline">
                  Create a Mentor account
                </Link>{" "}
                or read{" "}
                <Link href="/become-a-mentor" className="font-bold text-[#5145cd] hover:underline">
                  Become a Mentor
                </Link>
              </p>
            </div>

            {errorMsg && (
              <div className="animate-shake mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={oauthLoading || submitting}
              className="tactile tactile-target w-full py-2.5 px-4 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F9F9FB] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              {oauthLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#5145cd]" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-[#66666f]">
              <div className="h-px flex-1 bg-[#e7e7eb]" />
              <span>or sign in with email</span>
              <div className="h-px flex-1 bg-[#e7e7eb]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="mentor-email"
                  className="block text-xs font-bold text-[#171717] mb-1.5"
                >
                  Registered Account Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#66666f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="mentor-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-sm text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#5145cd]/20 focus:border-[#5145cd]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="mentor-password"
                    className="block text-xs font-bold text-[#171717]"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-[11px] font-semibold text-[#5145cd] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#66666f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="mentor-password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-sm text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#5145cd]/20 focus:border-[#5145cd]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#66666f] hover:text-[#171717] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || oauthLoading}
                className="tactile tactile-target w-full py-3 px-5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Authenticating Mentor...</span>
                  </>
                ) : (
                  <>
                    <span>Enter Mentor Console</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </MotionCard>
        </PageTransition>
      </div>
    </div>
  );
}

export default function MentorLoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafc] flex items-center justify-center text-xs font-mono text-[#66666f]">
          Loading Mentor Portal...
        </div>
      }
    >
      <MentorLoginContent />
    </React.Suspense>
  );
}
