import type { MentorPreview, MentorSlot } from "@/components/student/types";
import { PUBLIC_MENTOR_DISPLAY_RULES } from "@/config/advancement";

export interface PublicDirectoryMentor {
  id: string;
  slug: string;
  name: string;
  avatarUrl: string | null;
  employer: string;
  jobTitle: string;
  headline: string | null;
  bio: string | null;
  location: string | null;
  languages: string[];
  experienceYears: number;
  domains: string[];
  skills: string[];
  specialization: string | null;
  rating: number;
  reviewsCount: number;
  completedSessionsCount: number;
  slaComplianceRate: number;
  isAdvanced: boolean;
  isVerifiedFeatured: boolean;
  approvedServiceCodes: string[];
  customServiceCount: number;
  minPricePaise: number;
}

export interface RawAvailabilitySlot {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  timezone?: string;
}

export interface RawAvailabilityException {
  exceptionDate: string;
  exceptionType: string;
  startTime?: string | null;
  endTime?: string | null;
}

export interface RawBusyWindow {
  sessionStart: string;
  sessionEnd: string;
}

export interface HydratedBookingSlot extends MentorSlot {
  availabilitySlotId: string;
  sessionStartIso: string;
  sessionEndIso: string;
}

function normalizeTimeHHMM(raw: string): string {
  const parts = String(raw || "00:00").split(":");
  const hh = (parts[0] || "00").padStart(2, "0");
  const mm = (parts[1] || "00").padStart(2, "0");
  return `${hh}:${mm}`;
}

export function computeIstUpcomingSlots(params: {
  availabilitySlots: RawAvailabilitySlot[];
  exceptions: RawAvailabilityException[];
  busyWindows: RawBusyWindow[];
  durationMinutes?: number;
  daysAhead?: number;
}): HydratedBookingSlot[] {
  const {
    availabilitySlots,
    exceptions,
    busyWindows,
    durationMinutes = 45,
    daysAhead = 7,
  } = params;

  const result: HydratedBookingSlot[] = [];
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const minLeadMs = Date.now() + 15 * 60 * 1000;

  for (let d = 0; d < daysAhead; d++) {
    const targetUtc = new Date(Date.now() + istOffsetMs + d * 24 * 60 * 60 * 1000);
    const dateIso = targetUtc.toISOString().slice(0, 10);
    const dow = targetUtc.getUTCDay();

    const dateLabel = new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }).format(targetUtc);

    const dayExceptions = exceptions.filter((e) => e.exceptionDate === dateIso);
    const isFullDayBlocked = dayExceptions.some(
      (e) =>
        (e.exceptionType === "unavailable" || e.exceptionType === "blocked") &&
        !e.startTime &&
        !e.endTime
    );
    if (isFullDayBlocked) continue;

    // Include both recurring weekly slots and same-day/date-specific "override" exceptions
    const matchingWeekly = availabilitySlots.filter((s) => Number(s.dayOfWeek) === dow);
    const matchingOverrides = dayExceptions
      .filter((e) => e.exceptionType === "override" && e.startTime && e.endTime)
      .map((e, idx) => ({
        id: `override-${dateIso}-${idx}`,
        dayOfWeek: dow,
        startTime: String(e.startTime),
        endTime: String(e.endTime),
      }));

    const combinedRules = [...matchingWeekly, ...matchingOverrides];
    for (const s of combinedRules) {
      const startTime = normalizeTimeHHMM(s.startTime);
      const endTime = normalizeTimeHHMM(s.endTime);

      const ruleStartMs = new Date(`${dateIso}T${startTime}:00+05:30`).getTime();
      const ruleEndMs = new Date(`${dateIso}T${endTime}:00+05:30`).getTime();
      if (Number.isNaN(ruleStartMs) || Number.isNaN(ruleEndMs) || ruleEndMs <= ruleStartMs) continue;

      const blockedByException = dayExceptions.some((e) => {
        if (
          (e.exceptionType !== "unavailable" && e.exceptionType !== "blocked") ||
          !e.startTime ||
          !e.endTime
        ) {
          return false;
        }
        return startTime < e.endTime && endTime > e.startTime;
      });
      if (blockedByException) continue;

      const spanMinutes = (ruleEndMs - ruleStartMs) / 60000;
      const candidateStarts: number[] = [];
      if (spanMinutes >= durationMinutes * 2 && spanMinutes > 90) {
        // Slice multi-hour availability windows (or "Available Today" blocks) into clean hourly session starts
        for (let t = ruleStartMs; t + durationMinutes * 60000 <= ruleEndMs; t += 60 * 60 * 1000) {
          if (t > minLeadMs) candidateStarts.push(t);
        }
        // If current time is inside an active block today and >= durationMinutes remain, offer next 15m slot!
        if (candidateStarts.length === 0 && ruleStartMs <= minLeadMs) {
          const nextQuarterMs = Math.ceil(minLeadMs / (15 * 60000)) * (15 * 60000);
          if (nextQuarterMs + durationMinutes * 60000 <= ruleEndMs) {
            candidateStarts.push(nextQuarterMs);
          }
        }
      } else {
        if (ruleStartMs > minLeadMs) {
          candidateStarts.push(ruleStartMs);
        } else if (ruleEndMs >= minLeadMs + durationMinutes * 60000) {
          const nextQuarterMs = Math.ceil(minLeadMs / (15 * 60000)) * (15 * 60000);
          if (nextQuarterMs + durationMinutes * 60000 <= ruleEndMs) {
            candidateStarts.push(nextQuarterMs);
          }
        }
      }

      for (const startMs of candidateStarts) {
        const endMs = startMs + durationMinutes * 60 * 1000;
        const startIst = new Date(startMs + istOffsetMs);
        const endIst = new Date(endMs + istOffsetMs);
        const slotStartLabel = `${String(startIst.getUTCHours()).padStart(2, "0")}:${String(
          startIst.getUTCMinutes()
        ).padStart(2, "0")}`;
        const slotEndLabel = `${String(endIst.getUTCHours()).padStart(2, "0")}:${String(
          endIst.getUTCMinutes()
        ).padStart(2, "0")}`;

        const overlapsBusy = busyWindows.some((b) => {
          const bStart = new Date(b.sessionStart).getTime();
          const bEnd = new Date(b.sessionEnd).getTime();
          return startMs < bEnd && endMs > bStart;
        });

        const candidateKey = `${dateIso}__${slotStartLabel}`;
        const existingIdx = result.findIndex(
          (r) => r.sessionStartIso === new Date(startMs).toISOString()
        );
        const candidateSlot: HydratedBookingSlot = {
          id: `${candidateKey}__${s.id}`,
          availabilitySlotId: s.id.startsWith("override-") ? "" : s.id,
          dateLabel: d === 0 ? `Today (${dateLabel})` : dateLabel,
          timeLabel: `${slotStartLabel} – ${slotEndLabel} IST`,
          status: overlapsBusy ? "Unavailable" : "Available",
          sessionStartIso: new Date(startMs).toISOString(),
          sessionEndIso: new Date(endMs).toISOString(),
        };
        if (existingIdx >= 0) {
          // Prefer entry with a real weekly availabilitySlotId if both weekly & override cover the same start time
          if (!result[existingIdx].availabilitySlotId && candidateSlot.availabilitySlotId) {
            result[existingIdx] = candidateSlot;
          }
        } else {
          result.push(candidateSlot);
        }
      }
    }
  }

  return result;
}

export function mapDirectoryMentorToPreview(
  row: PublicDirectoryMentor,
  slots: HydratedBookingSlot[] = []
): MentorPreview {
  const showRating =
    Number(row.reviewsCount || 0) >=
    PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating;
  const ratingBadge = showRating
    ? ` · ${Number(row.rating || 0).toFixed(1)}★ (${row.reviewsCount})`
    : "";

  const verificationLabel = row.isAdvanced
    ? `Verified Pedigree • Advanced Mentor${ratingBadge}`
    : `Verified Pedigree • ${row.slaComplianceRate ?? 100}% 48h SLA${ratingBadge}`;

  const firstOpen = slots.find((s) => s.status === "Available");
  return {
    id: row.id,
    slug: row.slug || row.id,
    displayName: row.name || "Accredited Mentor",
    headline:
      row.headline || `${row.jobTitle} @ ${row.employer}`,
    bio:
      row.bio ||
      `${row.jobTitle} at ${row.employer} specializing in ${(row.domains || []).slice(0, 2).join(", ") || "career mentorship"}.`,
    experienceSummary: `${row.jobTitle} @ ${row.employer}`,
    verificationLabel,
    yearsOfExperience: Number(row.experienceYears || 0),
    domains: Array.isArray(row.domains) ? row.domains : [],
    approvedServiceIds: Array.isArray(row.approvedServiceCodes)
      ? row.approvedServiceCodes
      : [],
    languages: Array.isArray(row.languages) && row.languages.length > 0
      ? row.languages
      : ["English"],
    nextAvailableLabel: firstOpen
      ? `${firstOpen.dateLabel}, ${firstOpen.timeLabel}`
      : "View Live IST Calendar",
    availableSlots: slots,
  };
}

const IST_DAY_LABELS_LIST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const IST_MONTH_LABELS_LIST = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export interface PublicSlotDayResult {
  dateIso: string;
  label: string;
  slots: Array<{ id: string; startTime: string; endTime: string }>;
}

export function computePublicSlotDays(params: {
  slots: RawAvailabilitySlot[];
  exceptions: RawAvailabilityException[];
  busyWindows: RawBusyWindow[];
  daysAhead?: number;
}): PublicSlotDayResult[] {
  const { slots, exceptions, busyWindows, daysAhead = 7 } = params;
  const blockedDates = new Set(
    exceptions
      .filter(
        (e) =>
          (e.exceptionType === "blocked" || e.exceptionType === "unavailable") &&
          !e.startTime &&
          !e.endTime
      )
      .map((e) => e.exceptionDate)
  );

  const busyIntervals = busyWindows
    .map((bw) => ({
      startMs: Date.parse(bw.sessionStart),
      endMs: Date.parse(bw.sessionEnd),
    }))
    .filter((bw) => Number.isFinite(bw.startMs) && Number.isFinite(bw.endMs));

  const nowMs = Date.now();
  const minBookableMs = nowMs + 15 * 60 * 1000;
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const upcomingDays: PublicSlotDayResult[] = [];

  for (let offset = 0; offset < daysAhead; offset++) {
    const istAnchor = new Date(nowMs + istOffsetMs + offset * 86400 * 1000);
    const yyyy = istAnchor.getUTCFullYear();
    const mm = String(istAnchor.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(istAnchor.getUTCDate()).padStart(2, "0");
    const dateIso = `${yyyy}-${mm}-${dd}`;
    const dayOfWeek = istAnchor.getUTCDay();
    const label = `${IST_DAY_LABELS_LIST[dayOfWeek]}, ${istAnchor.getUTCDate()} ${IST_MONTH_LABELS_LIST[istAnchor.getUTCMonth()]}`;

    if (blockedDates.has(dateIso)) continue;

    const dayExceptions = exceptions.filter((e) => e.exceptionDate === dateIso);

    const daySlots = [
      ...slots
        .filter((sl) => sl.dayOfWeek === dayOfWeek)
        .map((sl) => ({ id: sl.id, startTime: normalizeTimeHHMM(sl.startTime), endTime: normalizeTimeHHMM(sl.endTime) })),
      ...dayExceptions
        .filter((e) => e.exceptionType === "override" && e.startTime && e.endTime)
        .map((e, idx) => ({
          id: `override-${dateIso}-${idx}`,
          startTime: normalizeTimeHHMM(String(e.startTime)),
          endTime: normalizeTimeHHMM(String(e.endTime)),
        })),
    ]
      .filter((sl) => {
        const blockedWindow = dayExceptions.some(
          (e) =>
            (e.exceptionType === "blocked" || e.exceptionType === "unavailable") &&
            e.startTime &&
            e.endTime &&
            sl.startTime < e.endTime &&
            sl.endTime > e.startTime
        );
        if (blockedWindow) return false;
        const slotStartMs = Date.parse(`${dateIso}T${sl.startTime}:00+05:30`);
        const slotEndMs = Date.parse(`${dateIso}T${sl.endTime}:00+05:30`);
        if (!Number.isFinite(slotStartMs) || slotStartMs <= minBookableMs) return false;
        const collides = busyIntervals.some(
          (bw) => bw.startMs < slotEndMs && bw.endMs > slotStartMs
        );
        return !collides;
      });

    if (daySlots.length > 0) {
      upcomingDays.push({ dateIso, label, slots: daySlots });
    }
  }

  return upcomingDays;
}
