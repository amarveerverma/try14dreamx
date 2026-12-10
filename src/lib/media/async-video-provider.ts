export type AsyncVideoMode = "external_link" | "cloudflare_r2";

export const ASYNC_VIDEO_CONFIG: {
  mode: AsyncVideoMode;
  maxDurationMinutes: number;
  allowedHosts: readonly string[];
} = {
  mode:
    process.env.NEXT_PUBLIC_ASYNC_VIDEO_MODE === "cloudflare_r2"
      ? "cloudflare_r2"
      : "external_link",
  maxDurationMinutes: 5,
  allowedHosts: [
    "loom.com",
    "www.loom.com",
    "youtube.com",
    "www.youtube.com",
    "youtu.be",
    "drive.google.com",
  ],
};

export interface VideoLinkValidation {
  valid: boolean;
  normalizedUrl: string | null;
  provider: "loom" | "youtube" | "gdrive" | "r2" | null;
  error?: string;
}

/**
 * Validates optional <=5-minute private/unlisted async video URLs (Loom, Unlisted YouTube, Google Drive)
 * and enforces strict lock on Anonymous Mode bookings where external URLs expose account identity.
 */
export function validateAsyncVideoLink(
  rawUrl: string | null | undefined,
  options: { isAnonymousMode?: boolean } = {}
): VideoLinkValidation {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: null, provider: null };
  }

  if (options.isAnonymousMode) {
    return {
      valid: false,
      normalizedUrl: null,
      provider: null,
      error:
        "External video links (Loom / YouTube / Drive) are disabled in Anonymous Mode to prevent account metadata leaks. Use written/PDF teardown instead.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      provider: null,
      error: "Invalid video URL. Paste an https:// Loom, Unlisted YouTube, or Google Drive link.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      normalizedUrl: null,
      provider: null,
      error: "Video URL must use https://.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host.includes("loom.com")) {
    return { valid: true, normalizedUrl: parsed.toString(), provider: "loom" };
  }
  if (host.includes("youtube.com") || host === "youtu.be") {
    return { valid: true, normalizedUrl: parsed.toString(), provider: "youtube" };
  }
  if (host === "drive.google.com") {
    return { valid: true, normalizedUrl: parsed.toString(), provider: "gdrive" };
  }

  return {
    valid: false,
    normalizedUrl: null,
    provider: null,
    error:
      "Unsupported video host. Only Loom, Unlisted YouTube, or Google Drive links (<= 5 min) are accepted.",
  };
}
