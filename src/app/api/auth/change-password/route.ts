import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const email = auth.user.email;
    if (!email) {
      return NextResponse.json(
        { error: "Password updates are unavailable for accounts without an email." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const oldPassword = String(body?.oldPassword || "");
    const newPassword = String(body?.newPassword || "");
    const confirmPassword = String(body?.confirmPassword || "");

    if (!oldPassword) {
      return NextResponse.json(
        { error: "Current (old) password is required." },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "New passwords do not match." },
        { status: 400 }
      );
    }
    if (oldPassword === newPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    const statelessClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const { error: verifyErr } = await statelessClient.auth.signInWithPassword({
      email,
      password: oldPassword,
    });

    if (verifyErr) {
      return NextResponse.json(
        { error: "Current password is incorrect. Please check and try again." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error: updateErr } = await admin.auth.admin.updateUserById(
      auth.user.id,
      { password: newPassword }
    );

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message || "Could not update password." },
        { status: 400 }
      );
    }

    // Refresh cookie session tokens so the user stays seamlessly authenticated after password rotation
    await auth.supabase.auth.signInWithPassword({
      email,
      password: newPassword,
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Network error while updating password.",
      },
      { status: 500 }
    );
  }
}
