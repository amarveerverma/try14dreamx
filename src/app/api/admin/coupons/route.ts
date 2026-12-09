import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  const auth = await requireAdminActor(request);
  if (!auth.ok) return auth.response;

  const db = createAdminClient();
  const { data: coupons, error } = await db
    .from("promo_coupons" as never)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true, coupons: coupons || [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminActor(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const rawCode = String(body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const title = String(body?.title || "").trim();
    const discountType =
      body?.discountType === "percent_capped" ? "percent_capped" : "flat_paise";
    const discountValue = Math.round(Number(body?.discountValue || 0));
    const maxDiscountPaise =
      body?.maxDiscountPaise !== undefined && body?.maxDiscountPaise !== null && body?.maxDiscountPaise !== ""
        ? Math.round(Number(body.maxDiscountPaise))
        : null;
    const minOrderPaise = Math.max(49900, Math.round(Number(body?.minOrderPaise || 49900)));
    const maxUsesTotal =
      body?.maxUsesTotal !== undefined && body?.maxUsesTotal !== null && body?.maxUsesTotal !== ""
        ? Math.max(1, Math.round(Number(body.maxUsesTotal)))
        : null;
    const maxUsesPerUser = Math.max(1, Math.round(Number(body?.maxUsesPerUser || 1)));
    const validUntil = body?.validUntil ? new Date(String(body.validUntil)).toISOString() : null;
    const eligibleServices =
      Array.isArray(body?.eligibleServices) && body.eligibleServices.length > 0
        ? body.eligibleServices.map((s: unknown) => String(s).toUpperCase())
        : ["ALL"];

    if (!rawCode || rawCode.length < 3 || !title) {
      return NextResponse.json(
        { error: "Coupon code (min 3 chars) and campaign title are required." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ error: "Discount value must be > 0." }, { status: 400 });
    }

    if (discountType === "percent_capped" && (discountValue > 30 || (maxDiscountPaise ?? 99999) > 30000)) {
      return NextResponse.json(
        { error: "Margin guardrail: Percentage coupons cannot exceed 30% or ₹300 cap." },
        { status: 400 }
      );
    }

    if (discountType === "flat_paise" && discountValue > 30000) {
      return NextResponse.json(
        { error: "Margin guardrail: Flat coupons cannot exceed ₹300 (30000 paise)." },
        { status: 400 }
      );
    }

    const db = createAdminClient();
    const { data, error } = await db
      .from("promo_coupons" as never)
      .insert({
        code: rawCode,
        title,
        discount_type: discountType,
        discount_value: discountValue,
        max_discount_paise: maxDiscountPaise,
        min_order_paise: minOrderPaise,
        eligible_services: eligibleServices,
        max_uses_total: maxUsesTotal,
        max_uses_per_user: maxUsesPerUser,
        valid_until: validUntil,
        created_by: auth.user.id,
      } as never)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, coupon: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create coupon." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminActor(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = String(body?.id || "").trim();
    const isActive = Boolean(body?.isActive);
    if (!id) {
      return NextResponse.json({ error: "Coupon id is required." }, { status: 400 });
    }

    const db = createAdminClient();
    const { data, error } = await db
      .from("promo_coupons" as never)
      .update({
        is_active: isActive,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, coupon: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update coupon." },
      { status: 500 }
    );
  }
}
