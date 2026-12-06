/**
 * DreamX Mentor Verification & AI Service Qualification Configuration
 */

export const MIN_MENTOR_YOE = 5;

export const AI_EVALUATOR_WEIGHTS = {
  challenger: 0.40,
  coaching: 0.35,
  alignment: 0.25,
} as const;

export const AI_QUALIFICATION_THRESHOLDS = {
  autoApproveScore: 85,
  humanReviewMinScore: 70,
  retakeCooldownDays: 7,
  minAnswersRequired: 3,
} as const;

export const WORK_EMAIL_OTP_CONFIG = {
  codeLength: 6,
  ttlMinutes: 10,
  resendCooldownSeconds: 60,
  maxVerificationAttempts: 5,
  maxRequestsPerHour: 5,
} as const;

export const VERIFICATION_DOCUMENT_CONFIG = {
  bucketName: process.env.SUPABASE_STORAGE_BUCKET_VERIFICATION || "mentor-verification",
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
  allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"] as const,
} as const;

export const FREE_WEBMAIL_DOMAINS = new Set<string>([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "rediffmail.com",
  "zoho.com",
]);

export const VERIFIED_CORPORATE_DOMAINS = new Set<string>([
  "google.com",
  "microsoft.com",
  "amazon.com",
  "meta.com",
  "apple.com",
  "netflix.com",
  "uber.com",
  "stripe.com",
  "atlassian.com",
  "flipkart.com",
  "swiggy.in",
  "zomato.com",
  "razorpay.com",
  "phonepe.com",
  "cred.club",
  "zerodha.com",
  "postman.com",
  "browserstack.com",
  "adobe.com",
  "salesforce.com",
  "oracle.com",
  "nvidia.com",
  "goldmansachs.com",
  "jpmorgan.com",
  "mckinsey.com",
]);

export function extractEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 ? parts[1] : "";
}

export function isFreeWebmailDomain(email: string): boolean {
  const domain = extractEmailDomain(email);
  return !domain || FREE_WEBMAIL_DOMAINS.has(domain);
}

export function isKnownCorporateDomain(email: string): boolean {
  const domain = extractEmailDomain(email);
  return Boolean(domain && VERIFIED_CORPORATE_DOMAINS.has(domain));
}

export type VerificationDocumentCategory =
  | "work_proof"
  | "government_id"
  | "degree"
  | "supporting";

export const VERIFICATION_DOC_TYPE_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
  category: VerificationDocumentCategory;
}> = [
  {
    value: "employment_proof",
    label: "Experience / Relieving Letter",
    category: "work_proof",
  },
  {
    value: "offer_letter",
    label: "Offer / Promotion Letter",
    category: "work_proof",
  },
  {
    value: "pay_slip_redacted",
    label: "Redacted Payslip / Form 16",
    category: "work_proof",
  },
  {
    value: "pan_masked",
    label: "Masked PAN (Last 4 Only)",
    category: "government_id",
  },
  {
    value: "aadhaar_masked",
    label: "Masked Aadhaar / National ID (Last 4 Only)",
    category: "government_id",
  },
  {
    value: "passport_masked",
    label: "Masked Passport (Photo Page)",
    category: "government_id",
  },
  {
    value: "degree_certificate",
    label: "University Degree",
    category: "degree",
  },
  {
    value: "supporting_proof",
    label: "Supporting Verification Document",
    category: "supporting",
  },
] as const;

export const DEFAULT_DOC_TYPE_BY_CATEGORY: Record<
  VerificationDocumentCategory,
  string
> = {
  work_proof: "employment_proof",
  government_id: "pan_masked",
  degree: "degree_certificate",
  supporting: "supporting_proof",
};
