"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function MentorWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading } = useAuth();

  // Auth and Mentor Role Gate (hook must be declared unconditionally before any early returns)
  React.useEffect(() => {
    if (pathname === "/mentor/login") return;
    if (!isLoading) {
      if (!user) {
        router.replace(`/mentor/login?redirect=${encodeURIComponent(pathname)}`);
      } else if (user.role === "student") {
        router.replace("/dashboard?notice=candidates_restricted_from_mentor_portal");
      } else if (user.role !== "mentor" && user.role !== "admin") {
        router.replace("/mentor/login");
      } else if (!user.onboarding_completed && pathname !== "/mentor/onboarding") {
        const isCookieOnboarded =
          typeof document !== "undefined" &&
          document.cookie.includes("dreamx_onboarded=true") &&
          document.cookie.includes("dreamx_role=mentor");
        if (!isCookieOnboarded) {
          router.replace("/mentor/onboarding");
        }
      }
    }
  }, [user, isLoading, pathname, router]);

  // If in dedicated mentor login, render standalone
  if (pathname === "/mentor/login") {
    return (
    <React.Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen w-full bg-[#fafafc] text-zinc-900">
          <div className="w-8 h-8 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-2" />
          <span className="text-xs font-semibold text-zinc-500 font-mono">Loading Workspace...</span>
        </div>
      }
    >
      {children}
    </React.Suspense>
  );
  }

  if (isLoading) {
    return (
      <>
        <div className="hidden" aria-hidden="true">
          {children}
        </div>
        <div className="flex flex-col items-center justify-center min-h-screen w-full bg-[#fafafc] text-[#171717]">
          <div className="w-10 h-10 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-semibold text-[#66666f] font-mono">
            Verifying Mentor Credentials...
          </span>
        </div>
      </>
    );
  }

  if (!user || (user.role !== "mentor" && user.role !== "admin")) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen w-full bg-[#fafafc] text-[#171717]">
        <div className="w-10 h-10 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-3" />
        <span className="text-xs font-semibold text-[#66666f] font-mono">
          Redirecting to authentication...
        </span>
      </div>
    );
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen w-full bg-[#fafafc] text-zinc-900">
          <div className="w-8 h-8 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-2" />
          <span className="text-xs font-semibold text-zinc-500 font-mono">Loading Workspace...</span>
        </div>
      }
    >
      {children}
    </React.Suspense>
  );
}
