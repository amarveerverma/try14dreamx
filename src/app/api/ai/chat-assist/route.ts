import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { buildStudentAiContext, callCareerGeminiJson } from "@/lib/ai/career-engine-ai";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const bookingId = String(body?.bookingId || "").trim();
    const mode = String(body?.mode || "summarize") as
      | "summarize"
      | "ask"
      | "extract_tasks"
      | "draft_reply";
    const question = String(body?.question || "").trim();

    if (!bookingId) {
      return NextResponse.json({ error: "bookingId is required." }, { status: 400 });
    }

    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, service_code, booking_ref, pre_session_notes")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const isStudent = booking.student_id === auth.user.id;
    const isMentor = booking.mentor_id === auth.user.id;
    if (!isStudent && !isMentor && auth.profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const [messagesRes, briefRes] = await Promise.all([
      auth.supabase
        .from("booking_messages" as never)
        .select("sender_role, body, created_at")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true }),
      auth.supabase
        .from("booking_prep_briefs" as never)
        .select("target_role, top_questions, service_specific_answers")
        .eq("booking_id", bookingId)
        .maybeSingle(),
    ]);

    const thread = (messagesRes.data || []) as Array<{
      sender_role: string;
      body: string;
      created_at: string;
    }>;

    let studentContext: unknown = null;
    if (isStudent) {
      const ctx = await buildStudentAiContext(auth.user.id);
      if (!ctx.consentEnabled) {
        return NextResponse.json(
          { error: "AI Assistant is disabled in your Privacy & Data Control Centre." },
          { status: 403 }
        );
      }
      studentContext = ctx.context;
    }

    const fallback = () => {
      if (mode === "draft_reply") {
        return {
          replyText:
            "Thanks for sharing your context! Let's focus our session on your highest-leverage blockers first—please ensure your latest artifact is uploaded so we can dive straight into actionable fixes.",
          summary: `Thread has ${thread.length} message(s).`,
          extractedTasks: [],
        };
      }
      if (mode === "extract_tasks") {
        const mentorMsgs = thread.filter((m) => m.sender_role === "mentor");
        return {
          replyText:
            mentorMsgs.length > 0
              ? `Extracted ${Math.min(3, mentorMsgs.length)} concrete task(s) from mentor messages.`
              : "No mentor advice messages yet to convert into tasks.",
          summary: `Reviewed ${thread.length} booking chat messages.`,
          extractedTasks: mentorMsgs.slice(-3).map((m, i) => ({
            title: `Follow up from chat #${i + 1}`,
            description: m.body.slice(0, 180),
          })),
        };
      }
      return {
        replyText:
          question
            ? `Based on your session context (${booking.service_code}), prioritize structured, quantified examples aligned to your target role and review any mentor notes before the call.`
            : `Thread summary (${thread.length} messages): Candidate and mentor are aligning on ${booking.service_code} deliverables.`,
        summary: `Thread contains ${thread.length} message(s).`,
        extractedTasks: [],
      };
    };

    const prompt = `You are DreamX's AI Chat Assistant (#8A).
Role calling you: ${isMentor ? "Mentor" : "Student"}
Mode: ${mode}
Service: ${booking.service_code}
Brief: ${JSON.stringify(briefRes.data || { note: booking.pre_session_notes || "" })}
${studentContext ? `Student Career Context (PII-stripped): ${JSON.stringify(studentContext)}` : ""}
Chat Thread: ${JSON.stringify(thread.slice(-15))}
${question ? `User Question: ${question}` : ""}

Return strictly JSON:
{
  "summary": "concise thread summary or key open question",
  "replyText": "helpful answer or editable mentor draft reply (never auto-sent)",
  "extractedTasks": [
    { "title": "short task", "description": "action detail" }
  ]
}`;

    const aiRes = await callCareerGeminiJson<{
      summary: string;
      replyText: string;
      extractedTasks: Array<{ title: string; description: string }>;
    }>(prompt, fallback);

    // When student triggers extract_tasks, save them directly as accepted Journey tasks cleanly
    let tasksSaved = 0;
    if (
      isStudent &&
      mode === "extract_tasks" &&
      Array.isArray(aiRes.data?.extractedTasks)
    ) {
      for (const t of aiRes.data.extractedTasks.slice(0, 3)) {
        if (!t?.title) continue;
        const { error: insErr } = await auth.supabase.from("career_journey_tasks").insert({
          user_id: auth.user.id,
          title: String(t.title).slice(0, 180),
          description: String(t.description || "Converted from booking chat").slice(0, 400),
          category: "chat_action_item",
          source_type: "booking_chat_ai",
          source_booking_id: bookingId,
          service_code: booking.service_code,
          status: "accepted",
          priority: "medium",
          accepted_at: new Date().toISOString(),
        });
        if (!insErr) tasksSaved++;
      }
    }

    return NextResponse.json({
      success: true,
      mode,
      summary: aiRes.data?.summary || "",
      replyText: aiRes.data?.replyText || "",
      extractedTasks: aiRes.data?.extractedTasks || [],
      tasksSaved,
      modelUsed: aiRes.modelUsed,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI Chat Assistant failed." },
      { status: 500 }
    );
  }
}
