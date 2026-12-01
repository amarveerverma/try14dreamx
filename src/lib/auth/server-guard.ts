import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseJs } from "@supabase/supabase-js";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/lib/supabase/server";
import type {
  AccountStandingStatus,
  Database,
  UserRole,
} from "@/lib/supabase/types";

export interface AuthenticatedProfile {
  id: string;
  role: UserRole;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  account_status: AccountStandingStatus;
  status_reason: string | null;
  onboarding_completed: boolean;
  admin_subrole: string | null;
}

export type MentorProfileRow =
  Database["public"]["Tables"]["mentor_profiles"]["Row"];

export type ActorSuccess = {
  ok: true;
  user: User;
  profile: AuthenticatedProfile;
  mentorProfile: MentorProfileRow | null;
  supabase: SupabaseClient<Database>;
};

export type ActorFailure = {
  ok: false;
  status: 401 | 403;
  error: string;
  response: NextResponse;
};

export type ActorResult = ActorSuccess | ActorFailure;

function makeFailure(status: 401 | 403, error: string): ActorFailure {
  return {
    ok: false,
    status,
    error,
    response: NextResponse.json({ error }, { status }),
  };
}

/**
 * Resolves the authenticated Supabase actor strictly from verified JWT/session
 * and authoritative `public.profiles` role — NEVER trusts client-supplied IDs,
 * user_metadata roles, or email substring heuristics.
 */
export async function getAuthenticatedActor(
  request?: NextRequest
): Promise<ActorResult> {
  const cookieClient = await createCookieSupabase();
  let activeClient = cookieClient as unknown as SupabaseClient<Database>;

  const initialRes = await activeClient.auth.getUser();
  let user = initialRes.data.user;
  const authError = initialRes.error;

  if ((!user || authError) && request) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseAnonKey) {
        const bearerClient = createSupabaseJs<Database>(
          supabaseUrl,
          supabaseAnonKey,
          {
            global: { headers: { Authorization: authHeader } },
          }
        );
        const bearerRes = await bearerClient.auth.getUser();
        if (bearerRes.data.user && !bearerRes.error) {
          user = bearerRes.data.user;
          activeClient = bearerClient;
        }
      }
    }
  }

  if (!user) {
    return makeFailure(401, "Unauthorized: Authentication required.");
  }

  const { data: profileRow, error: profileError } = await activeClient
    .from("profiles")
    .select(
      "id, role, full_name, email, phone, avatar_url, account_status, status_reason, onboarding_completed, admin_subrole"
    )
    .eq("id", user.id)
    .single();

  if (profileError || !profileRow) {
    return makeFailure(403, "Forbidden: Profile record not found or inaccessible.");
  }

  const profile: AuthenticatedProfile = {
    id: profileRow.id,
    role: profileRow.role,
    full_name: profileRow.full_name,
    email: profileRow.email ?? user.email ?? null,
    phone: profileRow.phone,
    avatar_url: profileRow.avatar_url,
    account_status:
      (profileRow.account_status as AccountStandingStatus) || "active",
    status_reason: profileRow.status_reason,
    onboarding_completed: Boolean(profileRow.onboarding_completed),
    admin_subrole: profileRow.admin_subrole,
  };

  let mentorProfile: MentorProfileRow | null = null;
  if (profile.role === "mentor" || profile.role === "admin") {
    const { data: mp } = await activeClient
      .from("mentor_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    mentorProfile = mp ?? null;
  }

  return {
    ok: true,
    user,
    profile,
    mentorProfile,
    supabase: activeClient,
  };
}

export async function requireRole(
  allowedRoles: UserRole[],
  request?: NextRequest,
  options?: { allowSuspended?: boolean }
): Promise<ActorResult> {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor;

  if (!allowedRoles.includes(actor.profile.role)) {
    return makeFailure(
      403,
      `Forbidden: Requires ${allowedRoles.join(" or ")} role.`
    );
  }

  if (
    !options?.allowSuspended &&
    actor.profile.account_status === "suspended"
  ) {
    return makeFailure(
      403,
      "Forbidden: Account is suspended. Submit an appeal in Mentor Verification & Standing."
    );
  }

  return actor;
}

export async function requireMentorActor(
  request?: NextRequest,
  options?: { allowSuspended?: boolean }
): Promise<ActorResult> {
  return requireRole(["mentor", "admin"], request, options);
}

export async function requireAdminActor(
  request?: NextRequest
): Promise<ActorResult> {
  const actor = await requireRole(["admin"], request);
  if (!actor.ok) return actor;
  if (actor.profile.account_status !== "active") {
    return makeFailure(403, "Forbidden: Admin standing must be active.");
  }
  return actor;
}
