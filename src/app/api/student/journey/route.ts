import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import type { Database } from "@/lib/supabase/types";

type ServiceCode = Database["public"]["Enums"]["service_code"];

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;
    const [tasksRes, eventsRes] = await Promise.all([
      auth.supabase
        .from("career_journey_tasks")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("career_journey_events")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    if (tasksRes.error) {
      return NextResponse.json({ error: tasksRes.error.message }, { status: 400 });
    }
    if (eventsRes.error) {
      return NextResponse.json({ error: eventsRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      tasks: tasksRes.data ?? [],
      events: eventsRes.data ?? [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load career journey." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      kind?: "task" | "milestone";
      title?: string;
      description?: string;
      category?: string;
      priority?: "high" | "medium" | "low";
      serviceCode?: ServiceCode;
    };

    const title = (body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    if (body.kind === "milestone") {
      const { data, error } = await auth.supabase
        .from("career_journey_events")
        .insert({
          user_id: auth.user.id,
          title,
          description: body.description?.trim() || "Student self-reported career milestone",
          category: (body.category || "Application Sent").trim(),
          metadata: { self_reported: true },
        })
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ success: true, event: data });
    }

    const { data, error } = await auth.supabase
      .from("career_journey_tasks")
      .insert({
        user_id: auth.user.id,
        title,
        description: body.description?.trim() || null,
        category: (body.category || "goal").trim(),
        source_type: "student",
        service_code: body.serviceCode ?? null,
        status: "accepted",
        priority: body.priority || "medium",
        accepted_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, task: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create journey item." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      taskId?: string;
      status?: "proposed" | "accepted" | "in_progress" | "completed" | "dismissed";
    };

    if (!body.taskId || !body.status) {
      return NextResponse.json(
        { error: "taskId and status are required." },
        { status: 400 }
      );
    }

    const validStatuses = new Set(["proposed", "accepted", "in_progress", "completed", "dismissed"]);
    if (!validStatuses.has(body.status)) {
      return NextResponse.json({ error: "Invalid task status." }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const updates: Database["public"]["Tables"]["career_journey_tasks"]["Update"] = {
      status: body.status,
      updated_at: nowIso,
    };

    if (body.status === "accepted") updates.accepted_at = nowIso;
    if (body.status === "completed") updates.completed_at = nowIso;

    const { data, error } = await auth.supabase
      .from("career_journey_tasks")
      .update(updates)
      .eq("id", body.taskId)
      .eq("user_id", auth.user.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (body.status === "completed") {
      await auth.supabase.from("career_journey_events").insert({
        user_id: auth.user.id,
        title: `Completed Journey Task: ${data.title}`,
        description: `Student marked "${data.title}" completed.`,
        category: "task_completed",
        metadata: { task_id: data.id, source_type: data.source_type },
      });
    }

    return NextResponse.json({ success: true, task: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update task." },
      { status: 500 }
    );
  }
}
