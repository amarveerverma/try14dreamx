"use client";

import * as React from "react";
import { AlertCircle, ExternalLink, FileText, Globe, Loader2 } from "lucide-react";

export interface CandidateArtifactsBarProps {
  bookingId: string;
  hasResume?: boolean;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  resumeLabel?: string;
}

function normalizeExternalUrl(raw?: string | null): string | null {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
    return cleaned;
  }
  return `https://${cleaned}`;
}

export function CandidateArtifactsBar({
  bookingId,
  hasResume = false,
  linkedinUrl,
  githubUrl,
  portfolioUrl,
  resumeLabel = "View Resume (PDF)",
}: CandidateArtifactsBarProps) {
  const [resumeBusy, setResumeBusy] = React.useState(false);
  const [resumeError, setResumeError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setResumeError(null);
  }, [bookingId]);

  const safeLinkedin = normalizeExternalUrl(linkedinUrl);
  const safeGithub = normalizeExternalUrl(githubUrl);
  const safePortfolio =
    normalizeExternalUrl(portfolioUrl) &&
    normalizeExternalUrl(portfolioUrl) !== normalizeExternalUrl(githubUrl)
      ? normalizeExternalUrl(portfolioUrl)
      : null;

  const handleOpenResume = async () => {
    setResumeBusy(true);
    setResumeError(null);
    try {
      const res = await fetch(
        `/api/mentor/sessions/resume?bookingId=${encodeURIComponent(bookingId)}`
      );
      const data = await res.json();
      if (!res.ok || !data.signedUrl) {
        setResumeError(
          data?.error || "Candidate has not uploaded or shared a resume for this booking."
        );
        return;
      }
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      setResumeError("Network error while fetching signed resume URL.");
    } finally {
      setResumeBusy(false);
    }
  };

  const hasAnyArtifact = Boolean(hasResume || safeLinkedin || safeGithub || safePortfolio);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {hasResume && (
          <button
            type="button"
            disabled={resumeBusy}
            onClick={handleOpenResume}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs font-semibold text-[#5145cd] hover:bg-indigo-100 disabled:opacity-60 cursor-pointer"
          >
            {resumeBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            <span>{resumeLabel}</span>
            <ExternalLink className="h-3 w-3" />
          </button>
        )}

        {safeLinkedin && (
          <a
            href={safeLinkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
          >
            <span>LinkedIn Profile</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {safeGithub && (
          <a
            href={safeGithub}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
          >
            <span>GitHub Profile</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {safePortfolio && (
          <a
            href={safePortfolio}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Portfolio</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {!hasAnyArtifact && (
          <p className="text-xs text-zinc-400 italic">
            Candidate has not added LinkedIn, GitHub, or a shared resume to their profile yet.
          </p>
        )}
      </div>

      {resumeError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>{resumeError}</span>
        </div>
      )}
    </div>
  );
}
