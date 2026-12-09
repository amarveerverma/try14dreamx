import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/service-role";
import { REFERRAL_CONFIG } from "@/config/referrals";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = decodeURIComponent(String(code || "")).trim().toUpperCase();
  const origin = request.nextUrl.origin;

  if (!cleanCode) {
    return NextResponse.redirect(new URL("/mentors", origin));
  }

  try {
    const db = createAdminClient();
    const { data: resolved } = await db.rpc(
      "resolve_referral_code_public" as never,
      { p_code: cleanCode } as never
    );

    const payload = (resolved || {}) as {
      valid?: boolean;
      code?: string;
      link_type?: string;
      mentor_slug?: string | null;
      target_mentor_id?: string | null;
      mentor_publishable?: boolean;
    };

    if (!payload.valid) {
      return NextResponse.redirect(new URL("/mentors", origin));
    }

    await db.rpc("record_referral_click" as never, { p_code: cleanCode } as never);

    let destPath = `/mentors?ref=${encodeURIComponent(payload.code || cleanCode)}`;
    if (payload.mentor_publishable && (payload.mentor_slug || payload.target_mentor_id)) {
      const identifier = payload.mentor_slug || payload.target_mentor_id;
      destPath = `/mentors/${encodeURIComponent(identifier!)}?ref=${encodeURIComponent(
        payload.code || cleanCode
      )}`;
    }

    const canonicalCode = payload.code || cleanCode;
    const ua = request.headers.get("user-agent") || "";
    const isSocialCrawler =
      /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|Applebot|Pinterest/i.test(
        ua
      );

    if (isSocialCrawler) {
      const destUrl = new URL(destPath, origin).toString();
      const posterUrl = `${origin}/api/referrals/poster/${encodeURIComponent(
        canonicalCode
      )}?format=square`;
      const esc = (s: string) =>
        s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const title =
        payload.link_type === "mentor_direct"
          ? "Book 1:1 Verified Mentorship on DreamX"
          : "You're Invited to DreamX — Unlock ₹10–₹100 Welcome Reward";
      const description =
        "Verified 5+ YoE industry mentors, Razorpay Nodal Escrow, and structured 48h diagnostic reports.";

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${esc(posterUrl)}" />
  <meta property="og:image:width" content="1080" />
  <meta property="og:image:height" content="1080" />
  <meta property="og:url" content="${esc(destUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(posterUrl)}" />
  <meta http-equiv="refresh" content="0;url=${esc(destUrl)}" />
</head>
<body>Redirecting to <a href="${esc(destUrl)}">DreamX</a>...</body>
</html>`;
      return new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    const res = NextResponse.redirect(new URL(destPath, origin));
    res.cookies.set("dx_ref", canonicalCode, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: REFERRAL_CONFIG.attributionWindowDays * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL("/mentors", origin));
  }
}
