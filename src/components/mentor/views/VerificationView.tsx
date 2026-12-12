"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import {
  DEFAULT_DOC_TYPE_BY_CATEGORY,
  VERIFICATION_DOC_TYPE_OPTIONS,
  type VerificationDocumentCategory,
} from "@/config";
import {
  AccountStandingActionItem,
  MentorProfileData,
  ServiceApproval,
  TrustPillar,
  VerificationDocumentItem,
  VerificationEventItem,
  getToneForStatus,
} from "../types";
import {
  ShieldCheck,
  UploadCloud,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Send,
  Loader2,
  Briefcase,
} from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

interface VerificationViewProps {
  profile: MentorProfileData;
  accountStatus?: string;
  statusReason?: string | null;
  isApplicantMode: boolean;
  trustPillars: TrustPillar[];
  serviceApprovals: ServiceApproval[];
  documents?: VerificationDocumentItem[];
  verificationEvents?: VerificationEventItem[];
  standingActions?: AccountStandingActionItem[];
  onUploadDocument?: (
    formData: FormData
  ) => Promise<{ ok: boolean; error?: string }>;
  onSubmitStandingAppeal?: (
    appealText: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSubmitAdditionalEvidence?: (payload: {
    documentType: string;
    summaryNote: string;
    fileName: string;
  }) => void;
  onRequestNewServiceApproval?: (payload: {
    serviceId: string;
    evidenceSummary: string;
  }) => void;
  onNavigate?: (tab: string) => void;
}

export function VerificationView({
  profile,
  accountStatus = "active",
  statusReason = null,
  isApplicantMode,
  trustPillars,
  serviceApprovals,
  documents = [],
  verificationEvents = [],
  standingActions = [],
  onUploadDocument,
  onSubmitStandingAppeal,
  onNavigate,
}: VerificationViewProps) {
  const hasWorkDoc = documents.some(
    (d) => d.documentCategory === "work_proof"
  );
  const hasGovId = documents.some(
    (d) => d.documentCategory === "government_id"
  );
  const identityPillar = trustPillars.find((p) => p.id === "identity");
  const employmentPillar = trustPillars.find((p) => p.id === "employment");
  const needsWorkDoc = !hasWorkDoc && employmentPillar?.status === "Pending";
  const needsIdentityDoc = !hasGovId && identityPillar?.status === "Pending";
  const reviewerRequestedMore = trustPillars.some(
    (p) =>
      p.status === "More information required" || Boolean(p.reviewerFeedback)
  );
  const allRequiredSubmitted =
    documents.length > 0 &&
    !needsWorkDoc &&
    !needsIdentityDoc &&
    !reviewerRequestedMore;

  const [documentCategory, setDocumentCategory] =
    React.useState<VerificationDocumentCategory>("work_proof");
  const [documentType, setDocumentType] = React.useState<string>(
    DEFAULT_DOC_TYPE_BY_CATEGORY.work_proof
  );
  const [maskedIdentifier, setMaskedIdentifier] = React.useState("");
  const [showAllCompleteUploader, setShowAllCompleteUploader] =
    React.useState(false);
  const userChangedCategoryRef = React.useRef(false);

  React.useEffect(() => {
    if (userChangedCategoryRef.current) return;
    if (needsWorkDoc) {
      setDocumentCategory("work_proof");
      setDocumentType(DEFAULT_DOC_TYPE_BY_CATEGORY.work_proof);
    } else if (needsIdentityDoc) {
      setDocumentCategory("government_id");
      setDocumentType(DEFAULT_DOC_TYPE_BY_CATEGORY.government_id);
    }
  }, [needsWorkDoc, needsIdentityDoc]);

  const handleCategoryChange = (nextCategory: VerificationDocumentCategory) => {
    userChangedCategoryRef.current = true;
    setDocumentCategory(nextCategory);
    setDocumentType(DEFAULT_DOC_TYPE_BY_CATEGORY[nextCategory]);
  };
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = React.useState(false);
  const [uploadMessage, setUploadMessage] = React.useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  const [appealText, setAppealText] = React.useState("");
  const [appealBusy, setAppealBusy] = React.useState(false);
  const [appealFeedback, setAppealFeedback] = React.useState<string | null>(null);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadMessage(null);
    if (!selectedFile) {
      setUploadMessage({
        text: "Please select a redacted PDF, JPG, or PNG evidence file.",
        tone: "error",
      });
      return;
    }
    if (!onUploadDocument) return;

    setUploadBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("documentCategory", documentCategory);
      fd.append("documentType", documentType);
      if (maskedIdentifier.trim()) {
        fd.append("maskedIdentifier", maskedIdentifier.trim());
      }
      const res = await onUploadDocument(fd);
      if (res.ok) {
        setUploadMessage({
          text: `Uploaded ${selectedFile.name} to encrypted verification storage.`,
          tone: "success",
        });
        setSelectedFile(null);
        setMaskedIdentifier("");
      } else {
        setUploadMessage({
          text: res.error || "Document upload failed.",
          tone: "error",
        });
      }
    } finally {
      setUploadBusy(false);
    }
  };

  const handleStandingAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitStandingAppeal || appealText.trim().length < 20) return;
    setAppealBusy(true);
    setAppealFeedback(null);
    try {
      const res = await onSubmitStandingAppeal(appealText.trim());
      if (res.ok) {
        setAppealFeedback(
          "Standing appeal submitted to the DreamX Trust Desk for review."
        );
        setAppealText("");
      } else {
        setAppealFeedback(res.error || "Failed to submit appeal.");
      }
    } finally {
      setAppealBusy(false);
    }
  };

  const approvedServicesCount = serviceApprovals.filter(
    (s) => s.status === "Approved"
  ).length;

  return (
    <div className="space-y-6">
      {/* Standing Banner if restricted / suspended / under_review */}
      {accountStatus !== "active" && (
        <MotionCard className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#BA1A1A] font-bold text-sm">
              <AlertTriangle className="h-4 w-4 text-[#BA1A1A]" />
              <span>Account Standing: {accountStatus.toUpperCase()}</span>
            </div>
            <StatusBadge label={accountStatus} tone="danger" />
          </div>
          <p className="text-xs text-rose-900">
            {statusReason ||
              "Your mentor account currently has an administrative restriction affecting live discovery or payouts. Submit a formal standing appeal below."}
          </p>
          {onSubmitStandingAppeal && (
            <form onSubmit={handleStandingAppeal} className="space-y-2.5 pt-1">
              <textarea
                rows={3}
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder="Explain context and corrective actions taken (minimum 20 characters)..."
                className="w-full rounded-xl border border-rose-200 bg-white p-3 text-xs text-[#18181B]"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#BA1A1A]">
                  {appealFeedback || "Appeals are logged immutably for Trust Desk review."}
                </span>
                <button
                  type="submit"
                  disabled={appealBusy || appealText.trim().length < 20}
                  className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#BA1A1A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                >
                  {appealBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Submit Standing Appeal</span>
                </button>
              </div>
            </form>
          )}
        </MotionCard>
      )}

      {/* Header Dossier Card */}
      <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={isApplicantMode ? "Verification Pending" : "Pedigree Verified"}
                tone={isApplicantMode ? "warning" : "success"}
              />
              <StatusBadge
                label={`Standing: ${accountStatus}`}
                tone={getToneForStatus(accountStatus)}
              />
              <StatusBadge
                label={`${approvedServicesCount} Qualified Service(s)`}
                tone={approvedServicesCount > 0 ? "primary" : "neutral"}
              />
            </div>
            <h2 className="mt-2.5 text-lg font-bold text-[#18181B]">
              Trust Verification & Pedigree Audit
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#73737C]">
              {profile.experienceVerificationLabel ||
                "Maintain verified corporate identity, documentary proof, SLA compliance, and payout configuration."}
            </p>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate("services")}
              className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] shrink-0 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Manage Service Qualifications</span>
            </button>
          )}
        </div>

        {/* Corporate Track Info */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-3.5 text-xs">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[#5145CD] shrink-0" />
            <div>
              <div className="text-[#73737C]">Employer / Pedigree</div>
              <div className="font-semibold text-[#18181B]">
                {profile.verifiedCompany ||
                  profile.pastEmployer ||
                  profile.currentRoleLabel ||
                  "Not Specified"}
              </div>
            </div>
          </div>
          <div>
            <div className="text-[#73737C]">Track Type</div>
            <div className="font-semibold text-[#18181B]">
              {profile.employmentType === "alumni"
                ? "Alumni Documentary Proof"
                : "Active Work Email OTP"}
            </div>
          </div>
          <div>
            <div className="text-[#73737C]">Verified Work Email</div>
            <div className="font-mono font-semibold text-[#18181B]">
              {profile.workEmail || "Pending / Documentary Track"}
            </div>
          </div>
        </div>
      </MotionCard>

      {/* 4 Trust Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {trustPillars.map((pillar) => (
          <MotionCard
            key={pillar.id}
            className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-[#18181B]">{pillar.title}</h3>
              <StatusBadge
                label={pillar.status}
                tone={getToneForStatus(pillar.status)}
              />
            </div>
            <ul className="space-y-1 text-xs text-[#73737C]">
              {pillar.requiredEvidence.map((req, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#73737C] shrink-0 mt-0.5" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
            {pillar.submittedEvidence.length > 0 && (
              <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-2.5 text-[11px] text-[#18181B]">
                <span className="font-semibold">Recorded:</span>{" "}
                {pillar.submittedEvidence.join(" • ")}
              </div>
            )}
            {pillar.reviewerFeedback && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
                <span className="font-semibold">Reviewer Feedback:</span>{" "}
                {pillar.reviewerFeedback}
              </div>
            )}
          </MotionCard>
        ))}
      </div>

      {/* Proof Completeness Guidance */}
      {allRequiredSubmitted && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#16834A]">
            <div className="font-bold">
              All Required Verification Proof Submitted ({documents.length} file
              {documents.length === 1 ? "" : "s"})
            </div>
            <p className="mt-0.5 text-emerald-800">
              Your employment and identity evidence are stored in the Trust Desk review queue. No further uploads are required unless requested.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllCompleteUploader((prev) => !prev)}
            className="tactile rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#16834A] hover:bg-emerald-50 shrink-0 cursor-pointer"
          >
            {showAllCompleteUploader
              ? "Hide Optional Uploader"
              : "+ Upload Supplemental Proof"}
          </button>
        </div>
      )}

      {hasWorkDoc && needsIdentityDoc && (
        <div className="rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF]/70 p-4 text-xs text-[#3828B5]">
          <div className="font-bold">
            Employment Proof Received — 1 Step Left: Masked Government ID
          </div>
          <p className="mt-0.5 text-[#3828B5]/90">
            Your employment proof is saved and under review. To clear Pillar 1 (Identity Verification), upload a masked Government ID (e.g., PAN last 4 digits) below.
          </p>
        </div>
      )}

      {/* Document Upload & Live Encrypted Repository */}
      <div
        className={
          !allRequiredSubmitted || showAllCompleteUploader
            ? "grid grid-cols-1 lg:grid-cols-2 gap-6"
            : "grid grid-cols-1 gap-6"
        }
      >
        {(!allRequiredSubmitted || showAllCompleteUploader) && (
          <form
            onSubmit={handleUploadSubmit}
            className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-[#5145CD]" />
              <h3 className="text-sm font-bold text-[#18181B]">
                {hasWorkDoc && needsIdentityDoc
                  ? "Upload Required Masked Govt ID"
                  : "Upload Additional Verification Evidence"}
              </h3>
            </div>
            <p className="text-xs text-[#73737C]">
              Files upload directly to private bucket storage with SHA-256 verification. Redact full Aadhaar/PAN numbers before upload.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#73737C] mb-1">
                  Category
                </label>
                <select
                  value={documentCategory}
                  onChange={(e) =>
                    handleCategoryChange(
                      e.target.value as VerificationDocumentCategory
                    )
                  }
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="work_proof">Employment / Alumni Proof</option>
                  <option value="government_id">Masked Govt ID</option>
                  <option value="degree">Degree Certificate</option>
                  <option value="supporting">Supporting Artifact</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#73737C] mb-1">
                  Document Type
                </label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
                >
                  {VERIFICATION_DOC_TYPE_OPTIONS.filter(
                    (opt) => opt.category === documentCategory
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73737C] mb-1">
                Masked Identifier / Reference Note (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., EMP-****-4419 or PAN ****9021K"
                value={maskedIdentifier}
                onChange={(e) => setMaskedIdentifier(e.target.value)}
                className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73737C] mb-1">
                Select Redacted File (PDF, PNG, JPG &bull; Max 10 MB)
              </label>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-dashed border-[#C7D2FE] bg-[#F7F7F8] px-3 py-2.5 text-xs text-[#18181B]"
              />
            </div>

            {uploadMessage && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  uploadMessage.tone === "success"
                    ? "border-emerald-200 bg-emerald-50 text-[#16834A]"
                    : "border-rose-200 bg-rose-50 text-[#BA1A1A]"
                }`}
              >
                {uploadMessage.text}
              </div>
            )}

            <button
              type="submit"
              disabled={uploadBusy || !onUploadDocument}
              className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-60 cursor-pointer"
            >
              {uploadBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5" />
              )}
              <span>Upload to Verification Vault</span>
            </button>
          </form>
        )}

        {/* Uploaded Documents & Audit Trail */}
        <div className="space-y-4">
          <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#5145CD]" />
                <h3 className="text-sm font-bold text-[#18181B]">
                  Submitted Verification Documents ({documents.length})
                </h3>
              </div>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-[#73737C]">
                No documentary files uploaded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#18181B] truncate">
                        {doc.originalFileName}
                      </span>
                      <StatusBadge
                        label={doc.status}
                        tone={getToneForStatus(doc.status)}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#73737C]">
                      <span>{doc.documentCategory}</span>
                      <span>•</span>
                      <span className="font-mono">{Math.round(doc.fileSizeBytes / 1024)} KB</span>
                      {doc.sha256Hash && (
                        <>
                          <span>•</span>
                          <span className="font-mono">
                            SHA256:{doc.sha256Hash.slice(0, 10)}
                          </span>
                        </>
                      )}
                    </div>
                    {doc.reviewerNotes && (
                      <p className="text-[11px] text-[#A7670B] bg-amber-50 px-2 py-1 rounded-lg">
                        {doc.reviewerNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </MotionCard>

          <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#5145CD]" />
              <h3 className="text-sm font-bold text-[#18181B]">
                Verification Audit Timeline
              </h3>
            </div>
            {verificationEvents.length === 0 && standingActions.length === 0 ? (
              <p className="text-xs text-[#73737C]">
                Audit events will appear as onboarding, documents, and Trust Desk reviews progress.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {verificationEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#73737C] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#18181B]">
                          {ev.eventType.replace(/_/g, " ")}
                        </span>
                        <span className="text-[10px] font-mono text-[#73737C]">
                          {new Date(ev.createdAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                      {ev.notes && (
                        <p className="text-[11px] text-[#73737C] mt-0.5">
                          {ev.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </MotionCard>
        </div>
      </div>
    </div>
  );
}
