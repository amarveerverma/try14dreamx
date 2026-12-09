"use client";

import * as React from "react";
import { createClient } from "./supabase/client";
import { launchRazorpayCheckout } from "./payments/razorpay-client";

export type UserRole = "student" | "mentor" | "admin";
export type MembershipTier = "free" | "pro" | "elite";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  segment?: string | null;
  onboarding_completed?: boolean;
  account_status?: "active" | "restricted" | "suspended" | "under_review";
  status_reason?: string | null;
}

export interface MembershipState {
  tier: MembershipTier;
  status: "active" | "none" | "expired";
  discountPercent: number;
  renewalDate?: string;
  annualBilling?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  membership: MembershipState;
  login: (role: UserRole, email?: string, name?: string) => void;
  logout: () => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<{ success: boolean; error?: string; role?: UserRole; onboarding_completed?: boolean }>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string
  ) => Promise<{ success: boolean; error?: string; hasSession?: boolean; alreadyExists?: boolean; role?: UserRole }>;
  signInWithGoogle: (roleHint?: UserRole, mode?: "login" | "signup") => Promise<void>;
  upgradeMembership: (tier: "pro" | "elite", annual?: boolean) => Promise<void>;
  cancelMembership: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

const defaultMembership: MembershipState = {
  tier: "free",
  status: "none",
  discountPercent: 0,
};

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [membership, setMembership] = React.useState<MembershipState>(defaultMembership);

  const supabase = React.useMemo(() => createClient(), []);

  // Fetch profile from public.profiles
  const fetchProfile = React.useCallback(async (userId: string, authUserEmail?: string, roleHint?: UserRole) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, role, avatar_url, phone, segment, onboarding_completed, account_status, status_reason")
        .eq("id", userId)
        .maybeSingle();

      // Check session user_metadata for role if not in data or if roleHint is provided
      let resolvedRole: UserRole = roleHint || "student";
      let resolvedName = "User";
      let resolvedOnboarding = false;

      if (!error && data) {
        resolvedRole = (data.role as UserRole) || roleHint || "student";
        resolvedName = data.full_name || authUserEmail?.split("@")[0] || "User";
        resolvedOnboarding = data.onboarding_completed ?? false;
      } else {
        // Fallback to session user_metadata & preserve prior onboarding flag if already verified locally
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const metaRole = sessionData?.session?.user?.user_metadata?.role as UserRole;
          const metaName = sessionData?.session?.user?.user_metadata?.full_name || sessionData?.session?.user?.user_metadata?.name;
          resolvedRole = (data?.role as UserRole) || metaRole || roleHint || "student";
          if (metaName) resolvedName = metaName;
        } catch {
          // ignore
        }
        if (typeof window !== "undefined") {
          try {
            const cached = JSON.parse(localStorage.getItem("dreamx_user") || "null");
            if (cached?.id === userId && cached?.onboarding_completed) {
              resolvedOnboarding = true;
            }
          } catch {}
        }
      }

      // Safety verification: if a mentor already has a mentor_profiles record, onboarding is complete
      if (resolvedRole === "mentor" && !resolvedOnboarding) {
        try {
          const { data: mp } = await supabase
            .from("mentor_profiles")
            .select("id")
            .eq("id", userId)
            .maybeSingle();
          if (mp?.id) {
            resolvedOnboarding = true;
          }
        } catch {
          // ignore
        }
      }

      const profile: UserProfile = {
        id: data?.id || userId,
        name: resolvedName,
        email: data?.email || authUserEmail || "",
        role: resolvedRole,
        avatar: data?.avatar_url || undefined,
        phone: data?.phone || undefined,
        segment: data?.segment || null,
        onboarding_completed: resolvedOnboarding,
        account_status: (data?.account_status as UserProfile["account_status"]) || "active",
        status_reason: data?.status_reason || null,
      };

      setUser(profile);
      if (typeof window !== "undefined") {
        localStorage.setItem("dreamx_user", JSON.stringify(profile));
        document.cookie = `dreamx_role=${profile.role}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `dreamx_auth=true; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `dreamx_onboarded=${profile.onboarding_completed ? "true" : "false"}; path=/; max-age=604800; SameSite=Lax`;
      }

      // Fetch verified membership from database (PRD §7.2, P10 Exit Criteria 2)
      try {
        const { data: memberData } = await supabase.rpc("get_user_membership", {
          p_user_id: userId,
        });

        if (memberData) {
          const m = memberData as {
            plan: MembershipTier;
            is_active: boolean;
            discount_pct: number;
            billing_cycle?: string;
            current_period_end?: string;
          };
          setMembership({
            tier: m.plan || "free",
            status: m.is_active ? "active" : "none",
            discountPercent: Math.round((m.discount_pct || 0) * 100),
            annualBilling: m.billing_cycle === "yearly",
            renewalDate: m.current_period_end
              ? new Date(m.current_period_end).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : undefined,
          });
        }
      } catch {
        // Fallback to default
      }

      return;
    } catch (err) {
      console.warn("Could not fetch remote profile:", err);
    }

    // Fallback if profile row is not yet indexed
    if (authUserEmail) {
      let fallbackRole: UserRole = roleHint || "student";
      if (!roleHint && typeof window !== "undefined") {
        const cookieRole = document.cookie
          .split("; ")
          .find((c) => c.startsWith("dreamx_role="))
          ?.split("=")[1] as UserRole;
        if (cookieRole === "mentor" || cookieRole === "admin") {
          fallbackRole = cookieRole;
        }
      }
      const fallbackProfile: UserProfile = {
        id: userId,
        name: authUserEmail.split("@")[0],
        email: authUserEmail,
        role: fallbackRole,
      };
      setUser(fallbackProfile);
      if (typeof window !== "undefined") {
        localStorage.setItem("dreamx_user", JSON.stringify(fallbackProfile));
        document.cookie = `dreamx_role=${fallbackProfile.role}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `dreamx_auth=true; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `dreamx_onboarded=${fallbackProfile.onboarding_completed ? "true" : "false"}; path=/; max-age=604800; SameSite=Lax`;
      }
    }
  }, [supabase]);

  // Initial Auth session detection
  React.useEffect(() => {
    // Immediate local cache sync to eliminate hydration lag
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("dreamx_user");
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch {
          // ignore
        }
      }
    }

    async function initAuth() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const metaRole = session.user.user_metadata?.role as UserRole | undefined;
          await fetchProfile(session.user.id, session.user.email, metaRole);
        } else {
          // Check local prototype session
          const stored = localStorage.getItem("dreamx_user");
          if (stored) {
            try {
              setUser(JSON.parse(stored));
            } catch {
              // ignore
            }
          }
        }
      } catch (err) {
        console.warn("Auth initialization error:", err);
      } finally {
        setIsLoading(false);
      }
    }

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          const metaRole = session.user.user_metadata?.role as UserRole | undefined;
          await fetchProfile(session.user.id, session.user.email, metaRole);
          if (typeof window !== "undefined" && !sessionStorage.getItem("dx_ref_attributed")) {
            sessionStorage.setItem("dx_ref_attributed", "1");
            const localCode = localStorage.getItem("dx_ref_code") || "";
            void fetch("/api/referrals/attribute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(localCode ? { code: localCode } : {}),
            }).catch(() => {});
          }
        } else if (event === "SIGNED_OUT") {
          setUser(null);
          localStorage.removeItem("dreamx_user");
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, fetchProfile]);

  const signInWithEmail = async (email: string, password: string, expectedRole?: UserRole) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Resolve true role and onboarding state BEFORE committing React user state or cookies
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, onboarding_completed")
          .eq("id", data.user.id)
          .maybeSingle();

        const metaRole = data.user.user_metadata?.role as UserRole | undefined;
        const actualRole: UserRole = (profile?.role as UserRole) || metaRole || "student";
        let actualOnboarded = profile?.onboarding_completed ?? false;

        if (actualRole === "mentor" && !actualOnboarded) {
          const { data: mp } = await supabase
            .from("mentor_profiles")
            .select("id")
            .eq("id", data.user.id)
            .maybeSingle();
          if (mp?.id) {
            actualOnboarded = true;
          }
        }

        // Strict portal role check: sign out immediately before setting user/cookies if role mismatches
        if (expectedRole && actualRole !== expectedRole) {
          await supabase.auth.signOut();
          setUser(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("dreamx_user");
            document.cookie = "dreamx_role=; path=/; max-age=0; SameSite=Lax";
            document.cookie = "dreamx_auth=; path=/; max-age=0; SameSite=Lax";
            document.cookie = "dreamx_onboarded=; path=/; max-age=0; SameSite=Lax";
          }
          return {
            success: false,
            role: actualRole,
            error:
              actualRole === "mentor"
                ? "Mentor accounts cannot login with the Student Login Portal. Because your account was registered as an Accredited Mentor, please sign in through the Mentor Login Portal."
                : actualRole === "admin"
                ? "Access Restricted: Administrator accounts must sign in via the Admin Console."
                : "Student/Candidate accounts cannot login with the Mentor Login Portal. Because your account was registered as a Candidate / Seeker, please sign in through the Student Login Portal.",
          };
        }

        await fetchProfile(data.user.id, data.user.email, actualRole);

        return {
          success: true,
          role: actualRole,
          onboarding_completed: actualOnboarded,
        };
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Authentication failed" };
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string
  ) => {
    try {
      const cleanEmail = email.trim().toLowerCase();

      // Clear any stale prior session/cookies before registering a new account
      if (typeof window !== "undefined") {
        localStorage.removeItem("dreamx_user");
        document.cookie = `dreamx_role=${role}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `dreamx_onboarded=false; path=/; max-age=604800; SameSite=Lax`;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            phone,
          },
        },
      });

      if (error) {
        const msg = error.message || "Registration failed.";
        const alreadyExists =
          msg.toLowerCase().includes("already registered") ||
          msg.toLowerCase().includes("already exists") ||
          msg.toLowerCase().includes("user already");
        return {
          success: false,
          error: alreadyExists
            ? "An account with this email address already exists. Please log in with your password."
            : msg,
          alreadyExists,
        };
      }

      // Check if user already exists (Supabase returns an empty identities array for existing users)
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          success: false,
          error: "An account with this email address already exists. Please log in with your password.",
          alreadyExists: true,
        };
      }

      // If no session was returned by signUp, attempt immediate sign-in with the credentials provided
      // because our database trigger auto_confirm_user() confirms the email immediately.
      let hasSession = !!data.session;
      if (!hasSession && data.user) {
        try {
          const { data: signInData } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (signInData?.session) {
            hasSession = true;
          }
        } catch {
          // ignore fallback attempt
        }
      }

      if (data.user) {
        const initialProfile: UserProfile = {
          id: data.user.id,
          name: fullName || cleanEmail.split("@")[0],
          email: cleanEmail,
          role,
          phone: phone || undefined,
          onboarding_completed: false,
        };
        setUser(initialProfile);
        if (typeof window !== "undefined") {
          localStorage.setItem("dreamx_user", JSON.stringify(initialProfile));
          document.cookie = `dreamx_role=${role}; path=/; max-age=604800; SameSite=Lax`;
          document.cookie = `dreamx_auth=true; path=/; max-age=604800; SameSite=Lax`;
          document.cookie = `dreamx_onboarded=false; path=/; max-age=604800; SameSite=Lax`;
        }
        if (hasSession) {
          await fetchProfile(data.user.id, data.user.email, role);
          const localCode =
            typeof window !== "undefined" ? localStorage.getItem("dx_ref_code") || "" : "";
          void fetch("/api/referrals/attribute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(localCode ? { code: localCode } : {}),
          }).catch(() => {});
        }
      }

      return { success: true, hasSession, role };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Registration failed" };
    }
  };

  const signInWithGoogle = async (roleHint: UserRole = "student", mode: "login" | "signup" = "login") => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    if (typeof window !== "undefined") {
      document.cookie = `dreamx_role=${roleHint}; path=/; max-age=604800; SameSite=Lax`;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/verify-email?role=${roleHint}&mode=${mode}`,
      },
    });
  };

  const login = (role: UserRole, email = "candidate@dreamx.in", name = "Candidate") => {
    if (process.env.NODE_ENV === "production") {
      console.warn("Prototype login is disabled in production.");
      return;
    }
    const validUuid =
      role === "admin"
        ? "00000000-0000-0000-0000-000000000001"
        : role === "mentor"
        ? "c1111111-2222-3333-4444-555555555501"
        : "a1111111-b222-c333-d444-e55555555501";

    const newUser: UserProfile = {
      id: validUuid,
      name,
      email,
      role,
    };
    setUser(newUser);
    if (typeof window !== "undefined") {
      localStorage.setItem("dreamx_user", JSON.stringify(newUser));
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    setUser(null);
    setMembership(defaultMembership);
    if (typeof window !== "undefined") {
      localStorage.removeItem("dreamx_user");
      localStorage.removeItem("dreamx_membership");
      document.cookie = "dreamx_role=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "dreamx_auth=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "dreamx_onboarded=; path=/; max-age=0; SameSite=Lax";
    }
  };

  const upgradeMembership = async (tier: "pro" | "elite", annual = false) => {
    const billingCycle = annual ? "yearly" : "monthly";
    const outcome = await launchRazorpayCheckout({
      description: `DreamX ${tier.toUpperCase()} (${annual ? "Annual" : "Monthly"})`,
      prefill: {
        name: user?.name,
        email: user?.email,
        contact: user?.phone,
      },
      createOrderBody: {
        purpose: "membership",
        plan: tier,
        billingCycle,
      },
      verifyBody: {
        purpose: "membership",
        plan: tier,
        billingCycle,
      },
    });

    if (outcome.status === "cancelled") {
      throw new Error("Payment cancelled before activation.");
    }
    if (outcome.status === "failed") {
      throw new Error(outcome.error);
    }

    if (user) {
      await fetchProfile(user.id, user.email);
    }
  };

  const cancelMembership = async () => {
    try {
      const res = await fetch("/api/membership/cancel", {
        method: "POST",
      });

      if (res.ok && user) {
        await fetchProfile(user.id, user.email);
      }
    } catch (err) {
      console.warn("Failed to cancel membership:", err);
    }
  };

  const refreshProfile = async () => {
    if (user?.id) {
      await fetchProfile(user.id, user.email);
    }
  };

  const completeOnboarding = async () => {
    if (!user?.id) return;
    try {
      await supabase
        .from("profiles")
        .update({ onboarding_completed: true, updated_at: new Date().toISOString() })
        .eq("id", user.id);

      setUser((prev) => (prev ? { ...prev, onboarding_completed: true } : null));
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("dreamx_user");
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            parsed.onboarding_completed = true;
            localStorage.setItem("dreamx_user", JSON.stringify(parsed));
            document.cookie = "dreamx_onboarded=true; path=/; max-age=604800; SameSite=Lax";
          } catch {
            // ignore
          }
        }
        document.cookie = "dreamx_onboarded=true; path=/; max-age=604800; SameSite=Lax";
      }
    } catch (err) {
      console.warn("Failed to complete onboarding:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isAuthenticated: !!user,
        isLoading,
        membership,
        login,
        logout,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        upgradeMembership,
        cancelMembership,
        refreshProfile,
        completeOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
