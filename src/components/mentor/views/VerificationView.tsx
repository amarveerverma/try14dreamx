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
  Send,
  Loader2,
  Briefcase,
  BadgeCheck,
  Award,
  Landmark,
} from "lucide-react";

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

const SHORT_DAY_LABEL: Record<string, string> = {
  identity: "Gov ID",
  employment: "Work",
  rubric: "Rubric",
  payout: "Payout",
};

function PillarIcon({ id }: { id: string }) {
  if (id === "identity") return <BadgeCheck className="h-5 w-5 text-[#5145CD]" />;
  if (id === "employment") return <Briefcase className="h-5 w-5 text-[#5145CD]" />;
  if (id === "rubric") return <Award className="h-5 w-5 text-[#5145CD]" />;
  return <Landmark className="h-5 w-5 text-[#5145CD]" />;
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
  const hasWorkDoc = documents.some((d) => d.documentCategory === "work_proof");
  const hasGovId = documents.some((d) => d.documentCategory === "government_id");
  const identityPillar = trustPillars.find((p) => p.id === "identity");
  const employmentPillar = trustPillars.find((p) => p.id === "employment");
  const needsWorkDoc = !hasWorkDoc && employmentPillar?.status === "Pending";
  const needsIdentityDoc = !hasGovId && identityPillar?.status === "Pending";
  const reviewerRequestedMore = trustPillars.some(
    (p) => p.status === "More information required" || Boolean(p.reviewerFeedback)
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
  const userChangedCategoryRef = React.useRef(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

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
          text: `Uploaded ${selectedFile.name} to encrypted verification vault.`,
          tone: "success",
        });
        setSelectedFile(null);
        setMaskedIdentifier("");
        if (fileInputRef.current) fileInputRef.current.value = "";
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
          "Standing appeal submitted immutably to the DreamX Trust Desk."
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
    <div className="space-y-5">
      {/* Standing Warning if Restricted */}
      {accountStatus !== "active" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 flex items-start gap-2.5 text-xs text-[#BA1A1A]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Account Standing: {accountStatus.toUpperCase()} — </span>
            {statusReason ||
              "Your mentor account currently has an administrative restriction affecting discovery or payouts. Submit a formal appeal in the right-hand Trust panel."}
          </div>
        </div>
      )}

      {/* 1. Top Dossier Hero Card (Stitch 02_verification) */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                <ShieldCheck className="h-3 w-3" />
                {isApplicantMode ? "Verification Pending" : "3-Check Verification"}
              </span>
              <StatusBadge
                label={`Standing: ${accountStatus}`}
                tone={getToneForStatus(accountStatus)}
              />
              <span className="inline-flex items-center rounded-full bg-[#F7F7F8] border border-[#E7E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#52525B]">
                {approvedServicesCount} Qualified Service(s)
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#18181B]">
              Trust Verification &amp; Pedigree Audit
            </h2>
            <p className="text-xs sm:text-sm text-[#73737C]">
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

        {/* Corporate Track Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-4 py-3 text-xs">
          <div className="min-w-0">
            <div className="text-[11px] text-[#73737C]">Employer / Pedigree</div>
            <div className="mt-0.5 font-bold text-[#18181B] truncate">
              {profile.verifiedCompany ||
                profile.pastEmployer ||
                profile.currentRoleLabel ||
                "Not Specified"}
            </div>
          </div>
          <div className="min-w-0 sm:border-l sm:border-[#E7E7EB] sm:pl-4">
            <div className="text-[11px] text-[#73737C]">Track Type</div>
            <div className="mt-0.5 font-bold text-[#18181B] truncate">
              {profile.employmentType === "alumni"
                ? "Alumni Documentary Proof"
                : "Active Work Email OTP"}
            </div>
          </div>
          <div className="min-w-0 sm:border-l sm:border-[#E7E7EB] sm:pl-4">
            <div className="text-[11px] text-[#73737C]">Verified Work Email</div>
            <div className="mt-0.5 flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-[#18181B] truncate">
                {profile.workEmail || "Documentary Track"}
              </span>
              {!isApplicantMode && (
                <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                  Verified ✓
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. 4 Trust Pillars (2x2 Compact Stitch Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {trustPillars.map((pillar) => {
          const isCleared = pillar.status === "Approved" || pillar.status === "Passed";
          return (
            <div
              key={pillar.id}
              className="rounded-2xl bg-white border border-[#E7E7EB] p-4 sm:p-5 flex items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center shrink-0">
                <PillarIcon id={pillar.id} />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#18181B] leading-snug">
                    {pillar.title}
                  </h3>
                  <StatusBadge
                    label={pillar.status}
                    tone={getToneForStatus(pillar.status)}
                    size="sm"
                  />
                </div>

                <p className="text-xs text-[#73737C] leading-relaxed">
                  {pillar.requiredEvidence.join(" · ")}
                </p>

                {pillar.submittedEvidence.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#F7F7F8] border border-[#E7E7EB] px-2.5 py-1 text-[11px] text-[#18181B] max-w-full truncate">
                    <CheckCircle2 className="h-3 w-3 text-[#16834A] shrink-0" />
                    <span className="truncate">
                      {SHORT_DAY_LABEL[pillar.id] ? `${SHORT_DAY_LABEL[pillar.id]}: ` : ""}
                      {pillar.submittedEvidence.join(" · ")}
                    </span>
                  </div>
                )}

                {!isCleared && pillar.reviewerFeedback && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900">
                    <span className="font-semibold">Reviewer Note:</span>{" "}
                    {pillar.reviewerFeedback}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Bottom Split: Document Vault & Evidence Uploader (7) + Compliance Audit Timeline & Appeal (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Document Vault & Evidence Uploader */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#18181B]">
              Document Vault &amp; Evidence Uploader
            </h3>
            <p className="text-xs text-[#73737C]">
              All records are stored in private encrypted storage with SHA-256 verification.
            </p>
          </div>

          {hasWorkDoc && needsIdentityDoc && (
            <div className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2.5 text-xs text-[#3828B5]">
              <strong>1 Step Left:</strong> Upload a redacted Government ID (`government_id`) below to clear Pillar 1.
            </div>
          )}

          {/* Unified Compact Upload Strip (Matches 02_verification dropzone strip) */}
          <form
            onSubmit={handleUploadSubmit}
            className="rounded-xl border border-dashed border-[#C7D2FE] bg-[#F5F3FF]/45 p-3.5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD] shrink-0">
                  <UploadCloud className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#18181B]">
                    {hasWorkDoc && needsIdentityDoc
                      ? "Upload Required Masked Govt ID"
                      : allRequiredSubmitted
                      ? "+ Upload Supplemental Proof"
                      : "Upload Verification Evidence"}
                  </div>
                  <div className="text-[11px] text-[#73737C]">
                    Max 10 MB · PDF, PNG, or JPG (redact Aadhaar/PAN numbers)
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={documentCategory}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as VerificationDocumentCategory)
                  }
                  className="rounded-lg border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B]"
                  aria-label="Document Category"
                >
                  <option value="work_proof">work_proof</option>
                  <option value="government_id">government_id</option>
                  <option value="degree">degree</option>
                  <option value="supporting">supporting</option>
                </select>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,image/png,image/jpeg"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="tactile rounded-lg bg-[#5145CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer"
                >
                  {selectedFile ? "Change File" : "Select File"}
                </button>
              </div>
            </div>

            {selectedFile && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[#C7D2FE]/60">
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="sm:col-span-5 rounded-lg border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs text-[#18181B]"
                >
                  {VERIFICATION_DOC_TYPE_OPTIONS.filter(
                    (opt) => opt.category === documentCategory
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Optional masked ref (e.g. PAN ****9021)"
                  value={maskedIdentifier}
                  onChange={(e) => setMaskedIdentifier(e.target.value)}
                  className="sm:col-span-4 rounded-lg border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs text-[#18181B]"
                />
                <button
                  type="submit"
                  disabled={uploadBusy || !onUploadDocument}
                  className="tactile sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                >
                  {uploadBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>Upload</span>
                </button>
              </div>
            )}

            {uploadMessage && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  uploadMessage.tone === "success"
                    ? "border-emerald-200 bg-emerald-50 text-[#16834A]"
                    : "border-rose-200 bg-rose-50 text-[#BA1A1A]"
                }`}
              >
                {uploadMessage.text}
              </div>
            )}
          </form>

          {/* 4-Column Document Vault Table */}
          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] p-8 text-center text-xs text-[#73737C]">
              No documentary files uploaded yet. Select a file above to upload into the Trust Vault.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E7E7EB] text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                    <th className="py-2.5 pr-3">Document</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">Size / Hash</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7EB]">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[#F7F7F8]">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2 font-semibold text-[#18181B]">
                          <FileText className="h-3.5 w-3.5 text-[#5145CD] shrink-0" />
                          <span className="truncate max-w-[190px]">{doc.originalFileName}</span>
                        </div>
                        {doc.reviewerNotes && (
                          <div className="text-[11px] text-[#A7670B] mt-0.5">
                            {doc.reviewerNotes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-mono text-[11px] text-[#73737C]">
                        {doc.documentCategory}
                      </td>
                      <td className="py-3 pr-3 font-mono text-[11px] text-[#73737C]">
                        <div>{Math.round(doc.fileSizeBytes / 1024)} KB</div>
                        {doc.sha256Hash && (
                          <div className="text-[10px]">
                            SHA:{doc.sha256Hash.slice(0, 8)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <StatusBadge
                          label={doc.status}
                          tone={getToneForStatus(doc.status)}
                          size="sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Compliance Audit Timeline & Standing Appeal */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#18181B]">
              Compliance Audit Timeline &amp; Standing Appeal
            </h3>
            <p className="text-xs text-[#73737C]">
              Chronological verification &amp; 48h SLA compliance milestones.
            </p>
          </div>

          {verificationEvents.length === 0 && standingActions.length === 0 ? (
            <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-4 text-xs text-[#73737C]">
              Audit events appear automatically as documents and Trust Desk reviews progress.
            </div>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1 pl-1">
              {verificationEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="relative pl-5 pb-2 border-l border-[#C7D2FE] last:border-transparent"
                >
                  <span className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-[#5145CD] ring-2 ring-white" />
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-bold text-[#18181B]">
                      {ev.eventType.replace(/_/g, " ")}
                    </span>
                    <span className="font-mono text-[10px] text-[#73737C] shrink-0">
                      {new Date(ev.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  {ev.notes && (
                    <p className="text-[11px] text-[#73737C] mt-0.5 leading-relaxed">
                      {ev.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Embedded Standing Appeal Form */}
          {onSubmitStandingAppeal && (
            <form
              onSubmit={handleStandingAppeal}
              className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2.5"
            >
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                Submit Standing Appeal / Pedigree Update
              </label>
              <textarea
                rows={3}
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder="Describe any pedigree update, SLA dispute, or standing review request (min 20 chars)..."
                className="w-full rounded-xl border border-[#E7E7EB] bg-white p-2.5 text-xs text-[#18181B] focus:border-[#5145CD] focus:outline-none"
              />
              {appealFeedback && (
                <p className="text-[11px] font-medium text-[#3828B5]">
                  {appealFeedback}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={appealBusy || appealText.trim().length < 20}
                  className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-50 cursor-pointer"
                >
                  {appealBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Submit Appeal</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
