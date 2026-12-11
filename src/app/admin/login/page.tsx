"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Lock, Mail, AlertCircle, Loader2, ArrowRight, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, signInWithEmail, isLoading } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "admin") {
        router.replace("/admin");
      } else {
        setErrorMsg(
          `Signed-in account (${user.email}) holds role "${user.role}" and is not authorized for Platform Administration.`
        );
      }
    }
  }, [user, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Enter your administrator email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithEmail(email.trim(), password, "admin");
      if (res.error) {
        setErrorMsg(res.error);
        setSubmitting(false);
        return;
      }
      router.replace("/admin");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-rose-grid text-[#1E1B2E] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#F5DCE8] rounded-3xl p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#A855F7] text-white flex items-center justify-center mx-auto shadow-pink-glow">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#1E1B2E]">
            DreamX Admin Control Center
          </h1>
          <p className="text-xs text-[#5B536E]">
            Restricted to verified platform administrators (<code className="font-mono text-[#DB2777]">profiles.role = admin</code>).
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-bold text-[#1E1B2E] mb-1.5">
              Administrator Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#9488A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@dreamx.in"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF7FA] border border-[#F5DCE8] text-sm text-[#1E1B2E] focus:outline-none focus:ring-2 focus:ring-[#EC4899]/20 focus:border-[#EC4899]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-bold text-[#1E1B2E] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#9488A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF7FA] border border-[#F5DCE8] text-sm text-[#1E1B2E] focus:outline-none focus:ring-2 focus:ring-[#EC4899]/20 focus:border-[#EC4899]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="tactile w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-pink-glow cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Admin Session...</span>
              </>
            ) : (
              <>
                <span>Access Control Center</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-[#F5DCE8] flex items-center justify-between text-xs text-[#5B536E]">
          <Link href="/login" className="hover:text-[#DB2777]">
            ← Student Login
          </Link>
          <Link href="/mentor/login" className="hover:text-[#DB2777]">
            Mentor Login →
          </Link>
        </div>
      </div>
    </div>
  );
}
