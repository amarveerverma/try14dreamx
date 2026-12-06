"use client";

import * as React from "react";
import {
  DEFAULT_DOC_TYPE_BY_CATEGORY,
  VERIFICATION_DOC_TYPE_OPTIONS,
  WORK_EMAIL_OTP_CONFIG,
  type VerificationDocumentCategory,
} from "@/config";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type {
  ApplicationStatusRecord,
  OnboardingDraftFormState,
  UploadedVerificationDoc,
  VerificationEventEntry,
} from "./types";

interface Step6VerificationProps {
  state: OnboardingDraftFormState;
  workEmailVerified: boolean;
  domainRecognized: boolean | null;
  uploadedDocs: UploadedVerificationDoc[];
  verificationEvents: VerificationEventEntry[];
  application: ApplicationStatusRecord | null;
  mentorVerificationStatus: string;
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
  onWorkEmailVerified: (email: string, domainRecognized: boolean) => void;
  onDocumentUploaded: (doc: UploadedVerificationDoc) => void;
  onRefreshStatus: () => Promise<void>;
}

export function Step6Verification({
  state,
  workEmailVerified,
  domainRecognized,
  uploadedDocs,
  verificationEvents,
  application,
  mentorVerificationStatus,
  onChange,
  onWorkEmailVerified,
  onDocumentUploaded,
  onRefreshStatus,
}: Step6VerificationProps) {
  const [otpCode, setOtpCode] = React.useState("");
  const [otpLoading, setOtpLoading] = React.useState(false);
  const [otpCooldownSec, setOtpCooldownSec] = React.useState(0);
  const [otpFeedback, setOtpFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [docCategory, setDocCategory] =
    React.useState<VerificationDocumentCategory>("work_proof");
  const [docType, setDocType] = React.useState<string>(
    DEFAULT_DOC_TYPE_BY_CATEGORY.work_proof
  );
  const userChangedCategoryRef = React.useRef(false);

  const hasWorkProofDoc = uploadedDocs.some(
    (d) => d.document_category === "work_proof"
  );
  const hasGovIdDoc = uploadedDocs.some(
    (d) => d.document_category === "government_id"
  );

  React.useEffect(() => {
    if (userChangedCategoryRef.current) return;
    if (hasWorkProofDoc && !hasGovIdDoc) {
      setDocCategory("government_id");
      setDocType(DEFAULT_DOC_TYPE_BY_CATEGORY.government_id);
    }
  }, [hasWorkProofDoc, hasGovIdDoc]);

  const handleCategoryChange = (nextCategory: VerificationDocumentCategory) => {
    userChangedCategoryRef.current = true;
    setDocCategory(nextCategory);
    setDocType(DEFAULT_DOC_TYPE_BY_CATEGORY[nextCategory]);
  };
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  // Live 1-second cooldown countdown timer
  React.useEffect(() => {
    if (otpCooldownSec <= 0) return;
    const t = setInterval(() => {
      setOtpCooldownSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [otpCooldownSec]);

  const handleSendOtp = async () => {
    setOtpFeedback(null);
    if (!state.workEmail.trim()) {
      setOtpFeedback({ type: "error", text: "Enter your corporate work email." });
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/api/mentor/verify-work-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_otp",
          workEmail: state.workEmail.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data?.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setOtpCooldownSec(data.retryAfterSeconds);
        }
        setOtpFeedback({
          type: "error",
          text: data?.error || "Could not send verification code.",
        });
      } else {
        setOtpCooldownSec(WORK_EMAIL_OTP_CONFIG.resendCooldownSeconds);
        setOtpFeedback({
          type: "success",
          text:
            data.message ||
            "6-digit verification code sent to your corporate inbox.",
        });
      }
    } catch (err: unknown) {
      setOtpFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Network error sending OTP.",
      });
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpFeedback(null);
    setOtpLoading(true);
    try {
      const res = await fetch("/api/mentor/verify-work-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_otp",
          workEmail: state.workEmail.trim(),
          otp: otpCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpFeedback({
          type: "error",
          text: data?.error || "Invalid or expired OTP.",
        });
      } else {
        onWorkEmailVerified(
          data.workEmail || state.workEmail.trim(),
          Boolean(data.domainRecognized)
        );
        setOtpFeedback({
          type: "success",
          text: data.message || "Work email verified!",
        });
      }
    } catch (err: unknown) {
      setOtpFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "OTP verification failed.",
      });
    } finally {
      setOtpLoading(false);
    }
  };

  const handleFileUpload = (file: File) => {
    setUploadError(null);
    setUploadProgress(5);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("documentCategory", docCategory);
    fd.append("documentType", docType);
    if (docCategory === "government_id" && state.idDocumentMasked.trim()) {
      fd.append("maskedIdentifier", state.idDocumentMasked.trim());
    }

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/mentor/verification/documents");

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(95, Math.round((ev.loaded / ev.total) * 100));
        setUploadProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && parsed.document) {
          setUploadProgress(100);
          onDocumentUploaded(parsed.document);
          setTimeout(() => setUploadProgress(null), 900);
        } else {
          setUploadProgress(null);
          setUploadError(parsed.error || "Document upload failed.");
        }
      } catch {
        setUploadProgress(null);
        setUploadError("Unexpected server response during upload.");
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      setUploadError("Network error uploading verification document.");
    };

    xhr.send(fd);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  const reviewStatus =
    application?.status || mentorVerificationStatus || "not_submitted";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 6 of 10 • Pedigree &amp; Trust Desk
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Professional Verification
          </h2>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Verify employment pedigree via active corporate work email OTP or encrypted documentary proof for Trust Desk audit.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100 self-start"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#5145cd] ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Refresh Review Status</span>
        </button>
      </div>

      {/* Live Review / Additional Information Request Banner */}
      {(application?.more_info_requested_message ||
        application?.reviewer_notes ||
        reviewStatus !== "not_submitted") && (
        <div
          className={`rounded-2xl border p-4 space-y-2 text-xs ${
            application?.more_info_requested_message
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : reviewStatus === "approved"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : reviewStatus === "rejected"
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#5145cd]" />
              Current Pedigree Review Status:{" "}
              <span className="uppercase">{reviewStatus.replace(/_/g, " ")}</span>
            </span>
          </div>
          {application?.more_info_requested_message && (
            <p className="font-medium">
              <strong>Additional Info Requested by Trust Desk:</strong>{" "}
              {application.more_info_requested_message}
            </p>
          )}
          {application?.reviewer_notes && (
            <p>
              <strong>Reviewer Note:</strong> {application.reviewer_notes}
            </p>
          )}
        </div>
      )}

      {/* Dual-Track Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onChange({ verificationTrack: "employed" })}
          className={`rounded-2xl border p-4 text-left transition-all ${
            state.verificationTrack === "employed"
              ? "border-[#5145cd] bg-[#5145cd]/6"
              : "border-[#e7e7eb] bg-[#fafafc] hover:border-zinc-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#171717] flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-[#5145cd]" />
              Track A: Active Work Email OTP
            </span>
            {workEmailVerified && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834a]">
                Verified
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#66666f] mt-1">
            Fast-track verification on corporate employer domains (excludes free webmail).
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChange({ verificationTrack: "alumni" })}
          className={`rounded-2xl border p-4 text-left transition-all ${
            state.verificationTrack === "alumni"
              ? "border-[#5145cd] bg-[#5145cd]/6"
              : "border-[#e7e7eb] bg-[#fafafc] hover:border-zinc-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#171717] flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-[#6b4c3b]" />
              Track B: Documentary Proof (Manual Review)
            </span>
            {uploadedDocs.some((d) => d.document_category === "work_proof") && (
              <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-[#5145cd]">
                Uploaded
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#66666f] mt-1">
            Upload offer letter, relieving certificate, or redacted payslip for Trust Desk audit.
          </p>
        </button>
      </div>

      {/* Track A Work Email OTP Box */}
      {state.verificationTrack === "employed" && (
        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#171717]">
              Corporate Email One-Time Password (OTP)
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                workEmailVerified
                  ? "bg-emerald-50 text-[#16834a] border border-emerald-200"
                  : "bg-white text-[#66666f] border border-[#e7e7eb]"
              }`}
            >
              {workEmailVerified ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Verified: {state.workEmail}</span>
                </>
              ) : (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  <span>Verification Pending</span>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              value={state.workEmail}
              onChange={(e) => onChange({ workEmail: e.target.value })}
              disabled={workEmailVerified}
              placeholder="name@company.com"
              className="flex-1 rounded-xl border border-[#e7e7eb] bg-white px-3.5 py-2.5 text-sm text-[#171717] disabled:bg-zinc-100"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={
                otpLoading ||
                workEmailVerified ||
                otpCooldownSec > 0 ||
                !state.workEmail.trim()
              }
              className="rounded-xl bg-[#5145cd] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4035b3] disabled:opacity-50 whitespace-nowrap"
            >
              {otpLoading ? (
                "Sending..."
              ) : workEmailVerified ? (
                "Email Verified"
              ) : otpCooldownSec > 0 ? (
                `Resend in ${otpCooldownSec}s`
              ) : (
                "Send Verification Code"
              )}
            </button>
          </div>

          {!workEmailVerified && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="flex-1 rounded-xl border border-[#e7e7eb] bg-white px-3.5 py-2.5 text-sm font-mono tracking-widest"
              />
              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={otpLoading || otpCode.trim().length !== 6}
                className="rounded-xl bg-[#16834a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#136c3d] disabled:opacity-50"
              >
                Verify 6-Digit Code
              </button>
            </div>
          )}

          {otpFeedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                otpFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {otpFeedback.text}
            </div>
          )}

          {workEmailVerified && domainRecognized === false && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
              Email verified cleanly! Because this corporate domain is not yet pre-listed in our fast-track registry, Trust Desk will finalize domain verification after submission (or you can attach a supporting document below to accelerate approval).
            </div>
          )}
        </div>
      )}

      {/* Document Upload Section (Primary for Documentary Track / Supporting for OTP Track) */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-[#171717]">
            {state.verificationTrack === "alumni"
              ? "Documentary Pedigree & Supporting Vault *"
              : "Supporting & KYC Document Upload (Optional for OTP Track)"}
          </h3>
          <p className="text-[11px] text-[#66666f] mt-0.5">
            Accepted formats: redacted PDF, JPG, PNG up to 10 MB. Stored encrypted in private Trust Desk storage with SHA-256 checksums.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#66666f] mb-1">
              Document Category
            </label>
            <div className="mb-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-3 text-xs space-y-1.5">
              <div className="font-semibold text-[#171717]">
                Documentary Proof Checklist
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#4a4a52]">1. Employment / Alumni Proof</span>
                <span
                  className={
                    hasWorkProofDoc
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-amber-700"
                  }
                >
                  {hasWorkProofDoc
                    ? "Submitted — Ready to continue"
                    : "Required for Track B"}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#4a4a52]">
                  2. Masked Govt ID (for Identity Verification)
                </span>
                <span
                  className={
                    hasGovIdDoc
                      ? "font-semibold text-emerald-700"
                      : "font-medium text-[#66666f]"
                  }
                >
                  {hasGovIdDoc
                    ? "Submitted"
                    : "Optional in onboarding (required before Trust Desk approval)"}
                </span>
              </div>
            </div>
            <select
              value={docCategory}
              onChange={(e) =>
                handleCategoryChange(e.target.value as VerificationDocumentCategory)
              }
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs font-semibold"
            >
              <option value="work_proof">Employment / Alumni Proof</option>
              <option value="government_id">Masked Govt ID</option>
              <option value="degree">Academic Degree</option>
              <option value="supporting">Supporting Evidence</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#66666f] mb-1">
              Document Type
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs font-semibold"
            >
              {VERIFICATION_DOC_TYPE_OPTIONS.filter(
                (opt) => opt.category === docCategory
              ).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#66666f] mb-1">
              KYC / Masked Ref (Last 4)
            </label>
            <input
              type="text"
              maxLength={12}
              value={state.idDocumentMasked}
              onChange={(e) => onChange({ idDocumentMasked: e.target.value })}
              placeholder="e.g., XXXX4821F"
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-xl bg-[#5145cd] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4035b3] cursor-pointer">
            {uploadProgress !== null && uploadProgress < 100 ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>Select &amp; Upload File</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="sr-only"
              disabled={uploadProgress !== null}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
                e.target.value = "";
              }}
            />
          </label>

          {uploadProgress !== null && (
            <div className="flex-1 min-w-[180px] space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#5145cd]">
                <span>Uploading to verification bucket...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#f0eded] overflow-hidden">
                <div
                  className="h-full bg-[#5145cd] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Uploaded Files List */}
        {uploadedDocs.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#66666f]">
              Uploaded Documents ({uploadedDocs.length})
            </div>
            {uploadedDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#171717] truncate">
                    {doc.original_file_name}
                  </div>
                  <div className="text-[11px] text-[#66666f]">
                    {doc.document_category} • {Math.round(doc.file_size_bytes / 1024)} KB • Uploaded{" "}
                    {new Date(doc.uploaded_at).toLocaleDateString("en-IN")}
                  </div>
                  {doc.reviewer_notes && (
                    <div className="mt-1 text-[11px] text-amber-800">
                      Note: {doc.reviewer_notes}
                    </div>
                  )}
                </div>
                <span className="self-start sm:self-auto rounded-full border border-[#e7e7eb] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#171717]">
                  {doc.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Trail */}
      {verificationEvents.length > 0 && (
        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
            <History className="h-3.5 w-3.5 text-[#5145cd]" />
            <span>Verification Audit History</span>
          </div>
          <div className="space-y-1.5">
            {verificationEvents.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#e7e7eb] px-3 py-2 text-[11px]"
              >
                <span className="text-[#171717] font-medium">
                  <strong>{ev.event_type.replace(/_/g, " ")}:</strong>{" "}
                  {ev.notes || ev.new_status || ""}
                </span>
                <span className="text-[#66666f] font-mono shrink-0">
                  {new Date(ev.created_at).toLocaleDateString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
