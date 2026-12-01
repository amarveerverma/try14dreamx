import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import type { ServiceCode } from "@/lib/supabase/types";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const serviceCode = String(body?.serviceCode || "") as ServiceCode;
    if (!serviceCode) {
      return NextResponse.json(
        { error: "serviceCode is required." },
        { status: 400 }
      );
    }

    const { data: approval, error: fetchErr } = await auth.supabase
      .from("mentor_service_approvals")
      .select("*")
      .eq("mentor_id", auth.user.id)
      .eq("service_code", serviceCode)
      .maybeSingle();

    if (fetchErr || !approval) {
      return NextResponse.json(
        { error: "Service record not found. Complete AI Service Qualification first." },
        { status: 404 }
      );
    }

    if (approval.status !== "approved") {
      return NextResponse.json(
        {
          error: `Cannot publish service ${serviceCode} (current approval status: ${approval.status}). Pass AI Qualification or Admin Review first.`,
        },
        { status: 403 }
      );
    }

    const wantActive =
      typeof body?.activeForBookings === "boolean"
        ? body.activeForBookings
        : approval.active_for_bookings;
    const directBookingEnabled =
      typeof body?.directBookingEnabled === "boolean"
        ? body.directBookingEnabled
        : approval.direct_booking_enabled;
    const smartMatchEnabled =
      typeof body?.smartMatchEnabled === "boolean"
        ? body.smartMatchEnabled
        : approval.smart_match_enabled;

    // Publication Gate Check when enabling live bookings
    if (wantActive) {
      if (auth.mentorProfile?.verification_status !== "approved") {
        return NextResponse.json(
          {
            error:
              "Pedigree verification must be approved before publishing a service live.",
          },
          { status: 403 }
        );
      }

      if (auth.profile.account_status !== "active") {
        return NextResponse.json(
          {
            error:
              "Your account standing must be active before enabling live bookings.",
          },
          { status: 403 }
        );
      }

      const { count: slotCount } = await auth.supabase
        .from("mentor_availability_slots")
        .select("id", { count: "exact", head: true })
        .eq("mentor_id", auth.user.id)
        .eq("is_active", true);

      if (!slotCount || slotCount === 0) {
        return NextResponse.json(
          {
            error:
              "Add at least one active recurring availability slot in Availability & Calendar before enabling live bookings.",
          },
          { status: 400 }
        );
      }
    }

    const { data: updated, error: updErr } = await auth.supabase
      .from("mentor_service_approvals")
      .update({
        active_for_bookings: wantActive,
        direct_booking_enabled: directBookingEnabled,
        smart_match_enabled: smartMatchEnabled,
        updated_at: new Date().toISOString(),
      })
      .eq("id", approval.id)
      .eq("mentor_id", auth.user.id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      serviceApproval: updated,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to toggle service." },
      { status: 500 }
    );
  }
}
