import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import {
  WORK_EMAIL_OTP_CONFIG,
  extractEmailDomain,
  isFreeWebmailDomain,
} from "@/config/qualification";

function getOtpSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RESEND_API_KEY ||
    "dreamx-local-dev-otp-hmac"
  );
}

function hashOtp(userId: string, email: string, code: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${userId}:${email.toLowerCase()}:${code}`)
    .digest("hex");
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const rawAction = String(body?.action || "");
    const rawEmail = String(body?.workEmail || body?.email || "")
      .trim()
      .toLowerCase();
    const rawCode = String(body?.otp || body?.code || "").trim();

    if (!rawEmail || !isValidEmailFormat(rawEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid corporate work email address." },
        { status: 400 }
      );
    }

    const domain = extractEmailDomain(rawEmail);
    if (isFreeWebmailDomain(rawEmail)) {
      return NextResponse.json(
        {
          error: `Personal webmail domains (@${domain}) are not accepted. Enter your official employer email or switch to the Documentary Proof verification track.`,
        },
        { status: 400 }
      );
    }

    const isSend = rawAction === "send" || rawAction === "send_otp";
    const isVerify = rawAction === "verify" || rawAction === "verify_otp";

    if (isSend) {
      const otpCode = crypto.randomInt(100000, 1000000).toString();
      const otpHash = hashOtp(auth.user.id, rawEmail, otpCode);

      const { data: issueRes, error: issueErr } = await auth.supabase.rpc(
        "issue_work_email_otp_challenge",
        {
          p_user_id: auth.user.id,
          p_work_email: rawEmail,
          p_domain: domain,
          p_otp_hash: otpHash,
          p_ttl_minutes: WORK_EMAIL_OTP_CONFIG.ttlMinutes,
        }
      );

      if (issueErr) {
        return NextResponse.json({ error: issueErr.message }, { status: 400 });
      }

      const result = issueRes as {
        success?: boolean;
        code?: string;
        error?: string;
        retry_after_seconds?: number;
        domain_recognized?: boolean;
        company_name?: string;
      } | null;

      if (!result?.success) {
        const status =
          result?.code === "RATE_LIMIT_EXCEEDED" ||
          result?.code === "RESEND_COOLDOWN"
            ? 429
            : 400;
        return NextResponse.json(
          {
            error: result?.error || "Unable to issue verification code.",
            code: result?.code,
            retryAfterSeconds: result?.retry_after_seconds,
          },
          { status }
        );
      }

      const resendKey = process.env.RESEND_API_KEY;
      const fromEmail =
        process.env.RESEND_FROM_EMAIL ||
        "DreamX Verification <onboarding@resend.dev>";

      if (!resendKey) {
        return NextResponse.json(
          {
            error:
              "Email verification service is not configured (RESEND_API_KEY missing). Please use the Documentary Proof verification track.",
          },
          { status: 503 }
        );
      }

      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [rawEmail],
          subject: "Your DreamX Corporate Verification Code",
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; border: 1px solid #e7e7eb; border-radius: 16px; background: #ffffff; color: #171717;">
              <div style="font-weight: 800; font-size: 16px; color: #5145cd; margin-bottom: 12px;">DreamX Mentor Verification</div>
              <p style="font-size: 14px; line-height: 1.5; color: #474554;">Use this 6-digit verification code to confirm your employment email (<strong>${rawEmail}</strong>):</p>
              <div style="margin: 20px 0; padding: 16px; text-align: center; background: #fafafc; border: 1px solid #e7e7eb; border-radius: 12px; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #171717; font-family: monospace;">
                ${otpCode}
              </div>
              <p style="font-size: 12px; color: #66666f;">Expires in ${WORK_EMAIL_OTP_CONFIG.ttlMinutes} minutes. We only use this address once to confirm employment — session notifications and payouts remain on your personal DreamX email.</p>
            </div>
          `,
        }),
      });

      if (!emailRes.ok) {
        const errBody = await emailRes.json().catch(() => ({}));
        const providerMsg =
          errBody?.message || `Email provider rejected request (${emailRes.status})`;
        return NextResponse.json(
          {
            error: `Could not send verification email to ${rawEmail}: ${providerMsg}. Verify your sending domain in Resend (RESEND_FROM_EMAIL) or upload documentary proof instead.`,
            providerStatus: emailRes.status,
            domainRecognized: Boolean(result.domain_recognized),
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        sent: true,
        workEmail: rawEmail,
        domain,
        domainRecognized: Boolean(result.domain_recognized),
        companyName: result.company_name || null,
        expiresInMinutes: WORK_EMAIL_OTP_CONFIG.ttlMinutes,
        message: result.domain_recognized
          ? `6-digit code sent to ${rawEmail}. Recognized domain (@${domain}) enables instant corporate verification.`
          : `6-digit code sent to ${rawEmail}. Once verified, domain @${domain} will be reviewed by our Trust Desk.`,
      });
    }

    if (isVerify) {
      if (!/^\d{6}$/.test(rawCode)) {
        return NextResponse.json(
          { error: "Please enter the exact 6-digit numeric verification code." },
          { status: 400 }
        );
      }

      const otpHash = hashOtp(auth.user.id, rawEmail, rawCode);
      const { data: verifyRes, error: verifyErr } = await auth.supabase.rpc(
        "verify_work_email_otp_challenge",
        {
          p_user_id: auth.user.id,
          p_work_email: rawEmail,
          p_otp_hash: otpHash,
        }
      );

      if (verifyErr) {
        return NextResponse.json({ error: verifyErr.message }, { status: 400 });
      }

      const result = verifyRes as {
        success?: boolean;
        verified?: boolean;
        domain?: string;
        domain_recognized?: boolean;
        code?: string;
        remaining_attempts?: number;
        error?: string;
      } | null;

      if (!result?.success || !result?.verified) {
        return NextResponse.json(
          {
            error: result?.error || "Invalid or expired verification code.",
            code: result?.code,
            remainingAttempts: result?.remaining_attempts,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        verified: true,
        workEmail: rawEmail,
        domain: result.domain || domain,
        domainRecognized: Boolean(result.domain_recognized),
        message: result.domain_recognized
          ? `Corporate email ${rawEmail} verified on recognized employer domain.`
          : `Work email ${rawEmail} verified. Your domain (@${domain}) will undergo Trust Desk review.`,
      });
    }

    return NextResponse.json(
      { error: "Invalid action. Expected 'send_otp' or 'verify_otp'." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("Work email verification route error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify work email." },
      { status: 500 }
    );
  }
}
