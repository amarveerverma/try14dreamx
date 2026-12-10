import "server-only";

import { createAdminClient } from "@/lib/supabase/service-role";
import { sanitizeLogString } from "@/lib/security/pii-sanitizer";

function stripPiiFromText(raw: string): string {
  return sanitizeLogString(String(raw || ""))
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/(?:\+?\d[\d\s\-()]{7,16}\d)/g, "[REDACTED_PHONE]");
}

const GEMINI_MODELS = [
  process.env.GEMINI_MODEL || "",
  "gemini-flash-latest",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
].filter(Boolean);

function sanitizePromptText(raw: string, maxLen = 6000): string {
  return String(raw || "")
    .replace(/<\/?untrusted_input>/gi, "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, maxLen);
}

export async function callCareerGeminiJson<T = Record<string, unknown>>(
  prompt: string,
  fallbackFn?: () => T
): Promise<{ data: T; modelUsed: string; degraded: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (fallbackFn) {
      return { data: fallbackFn(), modelUsed: "deterministic-fallback", degraded: true };
    }
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  let lastErr = "Unknown Gemini error";
  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        lastErr = `${model} HTTP ${res.status}: ${errText.slice(0, 180)}`;
        if (res.status === 404 || res.status === 400) continue;
        break;
      }

      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text || typeof text !== "string") continue;

      const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      return { data: JSON.parse(cleaned) as T, modelUsed: model, degraded: false };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e instanceof Error ? e.message : "Gemini request failed";
    }
  }

  if (fallbackFn) {
    return { data: fallbackFn(), modelUsed: `fallback(${lastErr.slice(0, 60)})`, degraded: true };
  }
  throw new Error(`AI service unavailable: ${lastErr}`);
}

export interface ReportQualityNudge {
  id: string;
  criterion:
    | "verdict_support"
    | "evidence_examples"
    | "specificity"
    | "role_fit"
    | "completeness"
    | "unsupported_claims"
    | "constructive_tone"
    | "contradictions"
    | "actionability";
  suggestion: string;
  fieldHint?: string;
}

export interface ReportQualityAuditResult {
  clarityScore: number;
  strengthsFound: string[];
  collaborativeNudges: ReportQualityNudge[];
  criteriaChecked: number;
}

export async function runReportQualityAudit(input: {
  serviceCode: string;
  targetRole?: string;
  verdict?: string;
  verdictRationale?: string;
  rubricScores: Record<string, number>;
  summaryNotes: string;
  strengths: string[];
  weaknesses: Array<{ weakness: string; evidence_example?: string; practical_step?: string }>;
  actionItems: Array<{ task?: string; action?: string; due_in?: string; timeframe?: string }>;
}): Promise<{ audit: ReportQualityAuditResult; modelUsed: string; degraded: boolean }> {
  const deterministicFallback = (): ReportQualityAuditResult => {
    const nudges: ReportQualityNudge[] = [];
    const strengthsFound: string[] = [];

    if (!input.verdict) {
      nudges.push({
        id: "verdict_missing",
        criterion: "verdict_support",
        suggestion:
          "Tip: Selecting a clear Verdict (Strong Hire / Lean Hire / Not Ready Yet) gives your candidate an unambiguous calibration benchmark.",
        fieldHint: "verdict",
      });
    } else if (!input.verdictRationale || input.verdictRationale.trim().length < 25) {
      nudges.push({
        id: "verdict_rationale_short",
        criterion: "verdict_support",
        suggestion:
          "Tip: Adding 1–2 sentences explaining why the evidence maps to your verdict reduces student follow-up questions.",
        fieldHint: "verdictRationale",
      });
    } else {
      strengthsFound.push("Clear Hire / Readiness verdict with rationale.");
    }

    const missingEvidence = input.weaknesses.filter(
      (w) => !w.evidence_example || w.evidence_example.trim().length < 15
    );
    if (input.weaknesses.length === 0) {
      nudges.push({
        id: "weakness_missing",
        criterion: "evidence_examples",
        suggestion:
          "Tip: Adding at least 1 concrete improvement point anchored on session evidence helps the candidate prepare a focused fix.",
        fieldHint: "weaknesses",
      });
    } else if (missingEvidence.length > 0) {
      nudges.push({
        id: "evidence_thin",
        criterion: "evidence_examples",
        suggestion:
          "Tip: Including a specific example from the student's resume, answer, or code on each weakness makes your feedback immediately actionable.",
        fieldHint: "weaknesses",
      });
    } else {
      strengthsFound.push("Weaknesses include concrete session evidence.");
    }

    if (input.summaryNotes.trim().length < 80) {
      nudges.push({
        id: "summary_brief",
        criterion: "specificity",
        suggestion:
          "Tip: Expanding your executive summary with 1–2 role-specific observations improves report clarity.",
        fieldHint: "summaryNotes",
      });
    } else {
      strengthsFound.push("Detailed executive summary.");
    }

    if (input.actionItems.length === 0) {
      nudges.push({
        id: "actions_missing",
        criterion: "actionability",
        suggestion:
          "Tip: Adding 1–2 concrete Career Journey tasks helps the candidate verify fixes within 7 days.",
        fieldHint: "actionItems",
      });
    } else {
      strengthsFound.push("Practical action plan steps included.");
    }

    const avgRubric =
      Object.values(input.rubricScores).reduce((a, b) => a + Number(b || 0), 0) /
      Math.max(1, Object.keys(input.rubricScores).length);
    if (input.verdict === "strong_hire" && avgRubric > 0 && avgRubric < 3.2) {
      nudges.push({
        id: "verdict_score_gap",
        criterion: "contradictions",
        suggestion:
          "Tip: Your rubric dimension average is below 3.2/5 while Verdict is Strong Hire—double-check if you meant Lean Hire or adjust rubric notes.",
        fieldHint: "verdict",
      });
    }

    const clarityScore = Math.max(55, Math.min(98, 96 - nudges.length * 9));
    return {
      clarityScore,
      strengthsFound,
      collaborativeNudges: nudges,
      criteriaChecked: 9,
    };
  };

  const prompt = `You are a collaborative, ego-safe Mentor Report Co-Pilot on DreamX.
Audit the draft report below across ALL 9 criteria:
1. verdict_support (does rationale support verdict?)
2. evidence_examples (are weaknesses backed by specific examples from resume/session?)
3. specificity (concrete vs generic feedback)
4. role_fit (aligned to service & target role)
5. completeness (summary, strengths, weaknesses, actions present)
6. unsupported_claims (claims without observed evidence)
7. constructive_tone (encouraging, respectful, non-demeaning)
8. contradictions (rubric scores vs verdict alignment)
9. actionability (practical step with realistic next move)

NEVER issue pass/fail or punitive tone. Phrase every suggestion warmly as an optional collaboration tip ("Tip: ...").
Do NOT mention any personal PII.

<untrusted_input>
${sanitizePromptText(JSON.stringify(input), 5000)}
</untrusted_input>

Return strictly JSON:
{
  "clarityScore": <number 0-100>,
  "strengthsFound": ["string", ...],
  "collaborativeNudges": [
    { "id": "short_snake_id", "criterion": "verdict_support|evidence_examples|specificity|role_fit|completeness|unsupported_claims|constructive_tone|contradictions|actionability", "suggestion": "Tip: ...", "fieldHint": "optional_field" }
  ],
  "criteriaChecked": 9
}`;

  const res = await callCareerGeminiJson<ReportQualityAuditResult>(prompt, deterministicFallback);
  return {
    audit: {
      clarityScore: Number(res.data?.clarityScore ?? 85),
      strengthsFound: Array.isArray(res.data?.strengthsFound) ? res.data.strengthsFound.slice(0, 5) : [],
      collaborativeNudges: Array.isArray(res.data?.collaborativeNudges)
        ? res.data.collaborativeNudges.slice(0, 6)
        : [],
      criteriaChecked: 9,
    },
    modelUsed: res.modelUsed,
    degraded: res.degraded,
  };
}

/**
 * Strictly PII-stripped career context builder for Student AI Assistant (#8A / #10).
 * Checks DPDP consent flag `allow_ai_career_assistant` before returning full context.
 */
export async function buildStudentAiContext(userId: string) {
  const admin = createAdminClient();

  const [profileRes, spRes, readinessRes, reportsRes, tasksRes, consentRes] = await Promise.all([
    admin.from("profiles").select("segment").eq("id", userId).maybeSingle(),
    admin
      .from("student_profiles")
      .select("target_role, target_domain, career_goals, skills, primary_challenge")
      .eq("id", userId)
      .maybeSingle(),
    admin
      .from("readiness_assessments")
      .select("overall_score, dimension_scores")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("session_reports")
      .select("*")
      .eq("student_id", userId)
      .eq("report_status", "submitted")
      .eq("is_latest", true)
      .order("submitted_at", { ascending: false })
      .limit(3),
    admin
      .from("career_journey_tasks")
      .select("id, title, status, priority")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    admin
      .from("user_privacy_consents" as never)
      .select("allow_ai_career_assistant")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const consentRow = consentRes.data as { allow_ai_career_assistant?: boolean } | null;
  if (consentRow && consentRow.allow_ai_career_assistant === false) {
    return { consentEnabled: false as const, context: null };
  }

  return {
    consentEnabled: true as const,
    context: {
      segment: profileRes.data?.segment || "early_career",
      targetRole: stripPiiFromText(spRes.data?.target_role || ""),
      targetDomain: stripPiiFromText(spRes.data?.target_domain || ""),
      careerGoals: spRes.data?.career_goals || [],
      skills: spRes.data?.skills || [],
      primaryChallenge: stripPiiFromText(spRes.data?.primary_challenge || ""),
      readinessScores: readinessRes.data
        ? {
            overallScore: readinessRes.data.overall_score,
            dimensionScores: readinessRes.data.dimension_scores,
          }
        : {},
      recentReports: (reportsRes.data || []).map((r) => {
        const ext = r as Record<string, unknown>;
        return {
          serviceCode: r.service_code,
          verdict: ext.verdict || null,
          weaknesses: ext.weaknesses_json || [],
          summarySnippet: stripPiiFromText(String(r.summary_notes || "").slice(0, 400)),
        };
      }),
      activeTasks: (tasksRes.data || []).map((t) => ({
        title: stripPiiFromText(t.title),
        status: t.status,
      })),
    },
  };
}

export async function runPrivacySafetyScan(text: string) {
  const raw = String(text || "");
  const emails = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const phones = raw.match(/(?:\+?\d[\d\s\-()]{7,16}\d)/g) || [];
  const socialLinks =
    raw.match(/https?:\/\/(?:www\.)?(?:linkedin\.com|github\.com|instagram\.com|twitter\.com|x\.com|t\.me)[^\s)]+/gi) ||
    [];
  const upiHandles = raw.match(/[a-zA-Z0-9.\-_]{2,}@(?:okicici|okhdfcbank|okaxis|oksbi|ybl|ibl|paytm|upi)\b/gi) || [];

  const findings: Array<{ type: string; count: number; advice: string }> = [];
  if (emails.length > 0) {
    findings.push({
      type: "email",
      count: emails.length,
      advice: "Remove email addresses before sharing anonymously.",
    });
  }
  if (phones.length > 0) {
    findings.push({
      type: "phone",
      count: phones.length,
      advice: "Mask phone numbers to protect personal contact privacy and stay on-platform.",
    });
  }
  if (socialLinks.length > 0) {
    findings.push({
      type: "social_link",
      count: socialLinks.length,
      advice: "Profile URLs reveal identity in Anonymous Mode; redact or disable link sharing.",
    });
  }
  if (upiHandles.length > 0) {
    findings.push({
      type: "off_platform_payment",
      count: upiHandles.length,
      advice: "Off-platform UPI/payment handles are unsafe; keep payments protected by DreamX Nodal Escrow.",
    });
  }

  let redactedText = stripPiiFromText(raw);
  for (const url of socialLinks) {
    redactedText = redactedText.replaceAll(url, "[REDACTED_PROFILE_URL]");
  }

  return {
    hasSensitivePii: findings.length > 0,
    findings,
    redactedText,
  };
}
