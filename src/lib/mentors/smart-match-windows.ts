/**
 * Shared IST Smart Match Window Builder & Parser
 * Used identically across Student booking flows and Mentor dispatch acceptance.
 */

export interface StructuredPreferredWindow {
  id: string;
  label: string;
  startIso: string;
  endIso: string;
  isSameDay: boolean;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function getIstDateOffsetIso(daysAhead = 0): string {
  return new Date(Date.now() + IST_OFFSET_MS + daysAhead * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export function formatIstShortDate(dateIso: string): string {
  const dt = new Date(`${dateIso}T12:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return dateIso;
  return dt.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function addMinutesToIstStamp(
  baseMs: number,
  durationMinutes: number
): { dateIso: string; startHHMM: string; endHHMM: string; startIso: string; endIso: string } {
  const istStart = new Date(baseMs + IST_OFFSET_MS);
  const dateIso = istStart.toISOString().slice(0, 10);
  const startHHMM = `${pad2(istStart.getUTCHours())}:${pad2(istStart.getUTCMinutes())}`;

  const istEnd = new Date(baseMs + durationMinutes * 60000 + IST_OFFSET_MS);
  const endHHMM = `${pad2(istEnd.getUTCHours())}:${pad2(istEnd.getUTCMinutes())}`;

  return {
    dateIso,
    startHHMM,
    endHHMM,
    startIso: new Date(baseMs).toISOString(),
    endIso: new Date(baseMs + durationMinutes * 60000).toISOString(),
  };
}

/**
 * Generates Uber-style immediate / same-day + upcoming IST windows starting 30 minutes from now.
 */
export function buildQuickSameDaySmartMatchWindows(
  durationMinutes = 45
): Array<{
  label: string;
  dateIso: string;
  timeRange: string;
  startIso: string;
  endIso: string;
  badge: string;
}> {
  const nowMs = Date.now();
  // Round to next 15m boundary + minimum 30m lead for Uber-style immediate dispatch
  const stepMs = 15 * 60 * 1000;
  const fastestMs = Math.ceil((nowMs + 30 * 60 * 1000) / stepMs) * stepMs;
  const plus2hMs = Math.ceil((nowMs + 120 * 60 * 1000) / stepMs) * stepMs;
  const todayIso = getIstDateOffsetIso(0);

  const slots: Array<{ ms: number; badge: string }> = [
    { ms: fastestMs, badge: "Fastest (~30m)" },
    { ms: plus2hMs, badge: "Today (+2h)" },
  ];

  // Also offer a curated evening or next-morning window if not already duplicated
  const eveningMs = new Date(`${todayIso}T20:00:00+05:30`).getTime();
  if (eveningMs > plus2hMs + 60 * 60 * 1000) {
    slots.push({ ms: eveningMs, badge: "Tonight IST" });
  } else {
    const tomorrowIso = getIstDateOffsetIso(1);
    slots.push({
      ms: new Date(`${tomorrowIso}T10:30:00+05:30`).getTime(),
      badge: "Tomorrow Morning",
    });
  }

  return slots.map((entry) => {
    const info = addMinutesToIstStamp(entry.ms, durationMinutes);
    const timeRange = `${info.startHHMM} – ${info.endHHMM} IST`;
    return {
      label: `${info.dateIso} · ${timeRange}`,
      dateIso: info.dateIso,
      timeRange,
      startIso: info.startIso,
      endIso: info.endIso,
      badge: entry.badge,
    };
  });
}

function parseRawWindowString(
  rawText: string,
  durationMinutes: number,
  fallbackIndex: number
): { startIso: string; endIso: string; label: string } {
  const clean = rawText.trim();
  const todayIso = getIstDateOffsetIso(0);

  const dateMatch = clean.match(/(\d{4}-\d{2}-\d{2})/);
  const dateIso = dateMatch ? dateMatch[1] : todayIso;

  // Matches "19:30 – 20:30", "19:30 - 20:30", or "19:30"
  const timeMatch = clean.match(/(\d{1,2}):(\d{2})(?:\s*(?:–|-|to)\s*(\d{1,2}):(\d{2}))?/);
  if (timeMatch) {
    const sh = Number(timeMatch[1]);
    const sm = Number(timeMatch[2]);
    if (sh >= 0 && sh <= 23 && sm >= 0 && sm <= 59) {
      const startIsoRaw = `${dateIso}T${pad2(sh)}:${pad2(sm)}:00+05:30`;
      const startDt = new Date(startIsoRaw);
      if (!Number.isNaN(startDt.getTime())) {
        let endDt: Date;
        if (timeMatch[3] !== undefined && timeMatch[4] !== undefined) {
          const eh = Number(timeMatch[3]);
          const em = Number(timeMatch[4]);
          endDt = new Date(`${dateIso}T${pad2(eh)}:${pad2(em)}:00+05:30`);
          if (Number.isNaN(endDt.getTime()) || endDt.getTime() <= startDt.getTime()) {
            endDt = new Date(startDt.getTime() + durationMinutes * 60000);
          }
        } else {
          endDt = new Date(startDt.getTime() + durationMinutes * 60000);
        }
        return {
          startIso: startDt.toISOString(),
          endIso: endDt.toISOString(),
          label: clean,
        };
      }
    }
  }

  // Safe progressive fallback (+1h + index*60m instead of all collapsing to identical +24h)
  const fallbackStart = new Date(Date.now() + (60 + fallbackIndex * 60) * 60000);
  const fallbackEnd = new Date(fallbackStart.getTime() + durationMinutes * 60000);
  const istStart = new Date(fallbackStart.getTime() + IST_OFFSET_MS);
  const fDate = istStart.toISOString().slice(0, 10);
  const fTime = `${pad2(istStart.getUTCHours())}:${pad2(istStart.getUTCMinutes())}`;
  return {
    startIso: fallbackStart.toISOString(),
    endIso: fallbackEnd.toISOString(),
    label: clean || `${fDate} · ${fTime} IST`,
  };
}

export function parseSmartMatchWindows(
  rawWindows: unknown,
  durationMinutes = 45
): StructuredPreferredWindow[] {
  const arr = Array.isArray(rawWindows) ? rawWindows : [];
  const todayIso = getIstDateOffsetIso(0);
  const parsed: StructuredPreferredWindow[] = [];
  const seen = new Set<string>();

  arr.forEach((item, idx) => {
    let startIso = "";
    let endIso = "";
    let label = "";

    if (typeof item === "string") {
      const res = parseRawWindowString(item, durationMinutes, idx);
      startIso = res.startIso;
      endIso = res.endIso;
      label = res.label;
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const explicitStart = obj.start || obj.startIso || obj.sessionStart;
      const explicitEnd = obj.end || obj.endIso || obj.sessionEnd;
      const rawLabel = typeof obj.label === "string" ? obj.label.trim() : "";

      if (explicitStart && !Number.isNaN(Date.parse(String(explicitStart)))) {
        startIso = new Date(String(explicitStart)).toISOString();
        if (explicitEnd && !Number.isNaN(Date.parse(String(explicitEnd)))) {
          endIso = new Date(String(explicitEnd)).toISOString();
        } else {
          endIso = new Date(Date.parse(startIso) + durationMinutes * 60000).toISOString();
        }
        if (rawLabel) {
          label = rawLabel;
        } else {
          const istStamp = addMinutesToIstStamp(Date.parse(startIso), durationMinutes);
          label = `${istStamp.dateIso} · ${istStamp.startHHMM} – ${istStamp.endHHMM} IST`;
        }
      } else if (rawLabel || typeof obj.dateIso === "string") {
        const composed = [obj.dateIso, rawLabel].filter(Boolean).join(" · ");
        const res = parseRawWindowString(composed, durationMinutes, idx);
        startIso = res.startIso;
        endIso = res.endIso;
        label = rawLabel || res.label;
      } else {
        const res = parseRawWindowString("", durationMinutes, idx);
        startIso = res.startIso;
        endIso = res.endIso;
        label = res.label;
      }
    }

    if (!startIso || !label) return;
    const dedupeKey = `${label}__${startIso.slice(0, 16)}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    const windowDateIst = new Date(Date.parse(startIso) + IST_OFFSET_MS)
      .toISOString()
      .slice(0, 10);

    parsed.push({
      id: `w-${idx}-${startIso.slice(11, 16)}`,
      label,
      startIso,
      endIso,
      isSameDay: windowDateIst === todayIso,
    });
  });

  return parsed;
}
