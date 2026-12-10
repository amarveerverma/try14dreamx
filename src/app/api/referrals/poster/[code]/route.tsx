import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { PUBLIC_MENTOR_DISPLAY_RULES } from "@/config/advancement";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = decodeURIComponent(String(code || "DREAMX")).trim().toUpperCase();
  const format = request.nextUrl.searchParams.get("format") === "story" ? "story" : "square";
  const template = request.nextUrl.searchParams.get("template") || "milestone";
  const badgeTitle = request.nextUrl.searchParams.get("badge") || "";

  const width = 1080;
  const height = format === "story" ? 1920 : 1080;
  const isStory = format === "story";

  let ownerName = "DreamX Verified Member";
  let ownerRole: "mentor" | "student" = "student";
  let employer = "Tier-1 Product Tech";
  let jobTitle = "Career Mentor";
  let completedSessions = 0;
  let rating = 0;
  let reviewsCount = 0;
  let totalXp = 0;
  let isAdvanced = false;

  try {
    const db = createAdminClient();
    const { data: codeRow } = await db
      .from("referral_codes" as never)
      .select("owner_user_id, owner_role")
      .eq("code", cleanCode)
      .maybeSingle();

    const row = codeRow as { owner_user_id?: string; owner_role?: "mentor" | "student" } | null;
    if (row?.owner_user_id) {
      ownerRole = row.owner_role === "mentor" ? "mentor" : "student";
      const [profRes, mpRes, completedStuRes] = await Promise.all([
        db
          .from("profiles")
          .select("full_name, achievement_points")
          .eq("id", row.owner_user_id)
          .maybeSingle(),
        ownerRole === "mentor"
          ? db
              .from("mentor_profiles")
              .select("current_employer, job_title, completed_sessions_count, rating, reviews_count, advancement_status")
              .eq("id", row.owner_user_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        ownerRole === "student"
          ? db
              .from("bookings")
              .select("id", { count: "exact", head: true })
              .eq("student_id", row.owner_user_id)
              .eq("status", "completed")
          : Promise.resolve({ count: 0 }),
      ]);

      const prof = (profRes.data || {}) as Record<string, unknown>;
      ownerName = String(prof.full_name || ownerName);
      totalXp = Number(prof.achievement_points || 0);

      if (ownerRole === "mentor" && mpRes.data) {
        const mp = mpRes.data as Record<string, unknown>;
        employer = String(mp.current_employer || employer);
        jobTitle = String(mp.job_title || jobTitle);
        completedSessions = Number(mp.completed_sessions_count || 0);
        rating = Number(mp.rating || 0);
        reviewsCount = Number(mp.reviews_count || 0);
        isAdvanced = ["approved", "partially_approved", "active"].includes(
          String(mp.advancement_status || "")
        );
      } else {
        completedSessions = Number(completedStuRes.count || 0);
      }
    }
  } catch {
    // Graceful fallback keeps poster rendering reliably
  }

  const shareUrl = `${request.nextUrl.origin}/r/${encodeURIComponent(cleanCode)}`;
  const qrDataUrl = await QRCode.toDataURL(shareUrl, {
    width: 240,
    margin: 1,
    color: { dark: "#0F0E17", light: "#FFFFFF" },
  });

  const isMentor = ownerRole === "mentor";
  const heroHeadline = isMentor
    ? template === "testimonial"
      ? "Verified 1:1 Career Mentorship"
      : badgeTitle
      ? `Unlocked: ${badgeTitle}`
      : isAdvanced
      ? "Level-2 Advanced Mentor"
      : "Verified Career Mentor"
    : template === "readiness"
    ? "Leveling Up My Tech Career"
    : badgeTitle
    ? `Badge Unlocked: ${badgeTitle}`
    : "Prepare Smarter With DreamX";

  const subHeadline = isMentor
    ? `${jobTitle} @ ${employer} · 1:1 Resume, Mock Interviews & Roadmaps`
    : "Join me on DreamX — book verified engineers and win up to ₹100 welcome discount!";

  const ctaTagline = isMentor
    ? `Book direct with ${ownerName.split(" ")[0]} via DreamX`
    : `Scan or use code ${cleanCode} • Win up to ₹100 off your 1st booking`;

  const statPills = isMentor
    ? [
        { label: "SESSIONS", value: `${completedSessions}+` },
        {
          label: "RATING",
          value:
            reviewsCount >= PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating
              ? `${rating.toFixed(1)}★`
              : "VERIFIED",
        },
        { label: "XP POINTS", value: `${totalXp} XP` },
      ]
    : [
        { label: "SESSIONS DONE", value: `${completedSessions}` },
        { label: "CAREER XP", value: `${totalXp} XP` },
        { label: "WELCOME PRIZE", value: "UP TO ₹100" },
      ];

  const accent = isMentor
    ? isAdvanced
      ? "#F59E0B"
      : "#10B981"
    : "#38BDF8";

  return new ImageResponse(
    (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: isStory ? "88px 72px" : "64px",
          background:
            "linear-gradient(135deg, #0D0B1A 0%, #1E1B4B 48%, #312E81 82%, #4338CA 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top Row: Brand Pill & Edition Tag */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "64px",
                height: "64px",
                borderRadius: "18px",
                backgroundColor: "#5145CD",
                border: "2px solid rgba(255,255,255,0.28)",
                fontSize: "26px",
                fontWeight: 900,
              }}
            >
              DX
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.5px" }}>
                DreamX
              </span>
              <span style={{ fontSize: "16px", color: "#C7D2FE" }}>
                Verified 1:1 Career Mentorship
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "12px 24px",
              borderRadius: "999px",
              backgroundColor: "rgba(255,255,255,0.12)",
              border: `2px solid ${accent}`,
              color: accent,
              fontSize: "18px",
              fontWeight: 800,
              letterSpacing: "1px",
            }}
          >
            {isMentor ? (isAdvanced ? "LEVEL 2 MILESTONE" : "VERIFIED MENTOR") : "DREAMX WRAPPED"}
          </div>
        </div>

        {/* Center Hero Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: isStory ? "34px" : "24px",
            padding: isStory ? "64px 52px" : "44px",
            borderRadius: "36px",
            backgroundColor: "rgba(15, 14, 23, 0.72)",
            border: "2px solid rgba(255,255,255,0.16)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <span
              style={{
                fontSize: "22px",
                fontWeight: 700,
                color: accent,
                textTransform: "uppercase",
                letterSpacing: "2px",
              }}
            >
              {ownerName}
            </span>
            <span
              style={{
                fontSize: isStory ? "68px" : "52px",
                fontWeight: 900,
                lineHeight: 1.08,
                letterSpacing: "-1.5px",
              }}
            >
              {heroHeadline}
            </span>
            <span
              style={{
                fontSize: isStory ? "28px" : "23px",
                color: "#E0E7FF",
                lineHeight: 1.38,
              }}
            >
              {subHeadline}
            </span>
          </div>

          {/* 3 Vibrant Stat Pills */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              gap: "18px",
              width: "100%",
            }}
          >
            {statPills.map((st) => (
              <div
                key={st.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  padding: "22px 20px",
                  borderRadius: "24px",
                  backgroundColor: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.14)",
                }}
              >
                <span
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#A5B4FC",
                    letterSpacing: "1px",
                  }}
                >
                  {st.label}
                </span>
                <span
                  style={{
                    fontSize: isStory ? "38px" : "32px",
                    fontWeight: 900,
                    marginTop: "6px",
                    color: "#FFFFFF",
                  }}
                >
                  {st.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom QR + Referral CTA Strip */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "28px 34px",
            borderRadius: "28px",
            backgroundColor: "#FFFFFF",
            color: "#0F0E17",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "72%" }}>
            <span style={{ fontSize: "18px", fontWeight: 800, color: "#4338CA" }}>
              REFERRAL CODE: {cleanCode}
            </span>
            <span style={{ fontSize: isStory ? "28px" : "24px", fontWeight: 800, lineHeight: 1.25 }}>
              {ctaTagline}
            </span>
            <span style={{ fontSize: "17px", color: "#4B5563" }}>
              {shareUrl}
            </span>
          </div>

          <img
            src={qrDataUrl}
            alt="DreamX Referral QR"
            width={150}
            height={150}
            style={{
              borderRadius: "16px",
              border: "2px solid #E5E7EB",
            }}
          />
        </div>
      </div>
    ),
    { width, height }
  );
}
