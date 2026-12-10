import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { buildStudentAiContext, callCareerGeminiJson } from "@/lib/ai/career-engine-ai";

interface GeneratedPlanItem {
  title: string;
  description: string;
  microSteps: string[];
  resources: Array<{ title: string; type: string; queryOrUrl: string }>;
  practicePrompts: string[];
  fixVerifyChecklistHint: string;
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const reportId = String(body?.reportId || "").trim();
    if (!reportId) {
      return NextResponse.json({ error: "reportId is required." }, { status: 400 });
    }

    const { data: report, error: rptErr } = await auth.supabase
      .from("session_reports")
      .select("*")
      .eq("id", reportId)
      .eq("student_id", auth.user.id)
      .maybeSingle();

    if (rptErr || !report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const ctxResult = await buildStudentAiContext(auth.user.id);
    if (!ctxResult.consentEnabled) {
      return NextResponse.json(
        {
          error:
            "AI Career Assistant consent is paused in your Privacy & Data Control Centre. Enable it to generate personalized AI plans.",
        },
        { status: 403 }
      );
    }

    const ext = report as Record<string, unknown>;
    const weaknesses = Array.isArray(ext.weaknesses_json) && ext.weaknesses_json.length > 0
      ? (ext.weaknesses_json as Array<{ weakness?: string; evidence_example?: string; practical_step?: string }>)
      : (report.growth_areas || []).slice(0, 3).map((g) => ({
          weakness: g,
          evidence_example: "",
          practical_step: "",
        }));

    const fallbackPlan = (): { tasks: GeneratedPlanItem[]; readinessPrepSummary: string } => {
      const items: GeneratedPlanItem[] = weaknesses.slice(0, 3).map((w, idx) => ({
        title: `Fix #${idx + 1}: ${w.weakness || "Address priority gap"}`,
        description:
          w.practical_step ||
          `Apply targeted revisions addressing "${w.weakness || "mentor feedback"}" within 7 days.`,
        microSteps: [
          "Audit your current artifact against the mentor's session evidence.",
          w.practical_step || "Apply 2–3 concrete quantified improvements.",
          "Self-review clarity & prepare diff notes for 7-Day Fix Verification.",
        ],
        resources: [
          {
            title: "Google XYZ Resume Bullet Formula",
            type: "Guide",
            queryOrUrl: "Accomplished [X] as measured by [Y], by doing [Z]",
          },
        ],
        practicePrompts: [
          `Can I defend the metrics/claims in "${w.weakness || "this section"}" cleanly in a 60-second interview answer?`,
        ],
        fixVerifyChecklistHint: "Highlight before/after changes before booking ₹149 Fix Verification.",
      }));
      return {
        tasks:
          items.length > 0
            ? items
            : [
                {
                  title: "Complete Deliverable Action Synthesis",
                  description: "Turn mentor feedback into concrete updates before your 7-day check.",
                  microSteps: [
                    "Read summary & rubric observations.",
                    "Apply top 2 structural edits.",
                  ],
                  resources: [],
                  practicePrompts: ["Explain your biggest improvement in 2 sentences."],
                  fixVerifyChecklistHint: "Ready for 7-Day Fix Verification once edits are complete.",
                },
              ],
        readinessPrepSummary:
          "Completing these micro-steps prepares your revised artifact for 7-Day Fix Verification without inflating readiness scores until verified.",
      };
    };

    const prompt = `You are DreamX's AI Student Improvement Assistant.
Convert the candidate's delivered mentor report weaknesses into practical micro-tasks, safe learning resources, practice prompts, and 7-Day Fix Verification prep tips.
IMPORTANT: Never alter or inflate numeric readiness scores — focus purely on concrete execution steps.

PII-Stripped Student Context:
${JSON.stringify(ctxResult.context)}

Report Weaknesses:
${JSON.stringify(weaknesses)}

Return strictly JSON:
{
  "readinessPrepSummary": "1-2 sentence summary",
  "tasks": [
    {
      "title": "concise action title",
      "description": "specific why/outcome",
      "microSteps": ["step 1", "step 2", "step 3"],
      "resources": [{"title": "string", "type": "Guide|Drill|Checklist", "queryOrUrl": "string"}],
      "practicePrompts": ["question 1"],
      "fixVerifyChecklistHint": "what to show mentor in ₹149 Fix Verification"
    }
  ]
}`;

    const aiRes = await callCareerGeminiJson<{
      tasks: GeneratedPlanItem[];
      readinessPrepSummary: string;
    }>(prompt, fallbackPlan);

    const tasksList =
      Array.isArray(aiRes.data?.tasks) && aiRes.data.tasks.length > 0
        ? aiRes.data.tasks.slice(0, 4)
        : fallbackPlan().tasks;

    const insertedIds: string[] = [];
    for (const item of tasksList) {
      const { data: inserted } = await auth.supabase
        .from("career_journey_tasks")
        .insert({
          user_id: auth.user.id,
          title: String(item.title || "AI Improvement Step").slice(0, 180),
          description: String(item.description || "").slice(0, 500),
          category: "ai_improvement_plan",
          source_type: "ai_improvement_plan",
          source_booking_id: report.booking_id,
          source_report_id: report.id,
          service_code: report.service_code,
          status: "accepted",
          priority: "high",
          accepted_at: new Date().toISOString(),
          micro_steps_json: Array.isArray(item.microSteps) ? item.microSteps : [],
          resources_json: Array.isArray(item.resources) ? item.resources : [],
          practice_prompts_json: Array.isArray(item.practicePrompts) ? item.practicePrompts : [],
          metadata: {
            fixVerifyChecklistHint: item.fixVerifyChecklistHint || "",
            modelUsed: aiRes.modelUsed,
          },
        } as never)
        .select("id")
        .single();
      if (inserted?.id) insertedIds.push(inserted.id);
    }

    return NextResponse.json({
      success: true,
      tasksInserted: insertedIds.length,
      readinessPrepSummary: aiRes.data?.readinessPrepSummary || fallbackPlan().readinessPrepSummary,
      tasks: tasksList,
      modelUsed: aiRes.modelUsed,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate improvement plan." },
      { status: 500 }
    );
  }
}
