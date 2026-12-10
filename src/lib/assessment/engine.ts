/**
 * DreamX Service Qualification Blueprints & Scoring Bridge
 * Canonical 3-scenario interview blueprints for all 6 MVP Mentor Services
 * (S01, S02, S03, S05, S06, S09) plus Phase-2 SKU compatibility.
 */

import type { ServiceCode } from "@/lib/supabase/types";
import {
  computeDeterministicAssessmentResult,
  type QuestionEvaluationScores,
} from "./scoring";

export interface AssessmentQuestion {
  id: string;
  questionNumber: number;
  scenarioTitle: string;
  candidateContext: string;
  challengePrompt: string;
  expectedKeyElements: string[];
  rubricHints: {
    challengerCriteria: string;
    coachingCriteria: string;
    alignmentCriteria: string;
  };
}

export interface ServiceAssessmentBlueprint {
  serviceCode: ServiceCode;
  serviceTitle: string;
  targetDomain: string;
  durationMinutes: number;
  passingScore: number;
  questions: AssessmentQuestion[];
}

export interface EvaluatorScoreBreakdown {
  challengerScore: number;
  coachingScore: number;
  alignmentScore: number;
  totalScore: number;
  criticalGatesPassed: boolean;
  status: "passed" | "review_required" | "failed" | "retake_allowed" | "appealed";
  feedback: {
    challengerFeedback: string;
    coachingFeedback: string;
    alignmentFeedback: string;
    overallSummary: string;
    strengths: string[];
    improvements: string[];
    criticalGateFailures?: string[];
  };
}

const CORE_SERVICE_BLUEPRINTS: Record<
  "S01" | "S02" | "S03" | "S04" | "S05" | "S06" | "S07" | "S08" | "S09" | "S10",
  ServiceAssessmentBlueprint
> = {
  S01: {
    serviceCode: "S01",
    serviceTitle: "Resume Line-by-Line Teardown (Resume Review)",
    targetDomain: "Profile Polish & Impact",
    durationMinutes: 20,
    passingScore: 85,
    questions: [
      {
        id: "s01_q1",
        questionNumber: 1,
        scenarioTitle: "Vague Engineering Impact Bullets",
        candidateContext:
          "A Backend Engineer (2 YoE) submits a resume with: 'Worked on payment microservice integration using Go and Docker' and 'Fixed critical bugs in production database'.",
        challengePrompt:
          "How do you guide this candidate to rewrite these bullets into quantified XYZ/STAR impact statements without fabricating metrics?",
        expectedKeyElements: [
          "Google XYZ / STAR structure",
          "Discovery questions to uncover real metrics (latency, error rate, throughput, checkout conversion)",
          "Clarifying individual ownership vs team delivery",
          "Warning against inventing fake statistics",
        ],
        rubricHints: {
          challengerCriteria: "Insists on concrete technical & business metrics rather than cosmetic adjective edits.",
          coachingCriteria: "Asks targeted questions that help candidates extract metrics honestly.",
          alignmentCriteria: "Reflects Tier-1 product engineering screening standards.",
        },
      },
      {
        id: "s01_q2",
        questionNumber: 2,
        scenarioTitle: "Career Break & Multiple Short Stints",
        candidateContext:
          "A candidate took an 8-month family care sabbatical and previously held three 6–9 month stints at early-stage startups.",
        challengePrompt:
          "How do you coach the candidate to frame this history transparently on a 1-page resume without triggering recruiter flight-risk filters?",
        expectedKeyElements: [
          "Concise transparent framing without over-apologizing",
          "Consolidating short freelance/contract work cleanly if factually accurate",
          "Focusing top visual hierarchy on shipped production scope",
          "Honest timeline integrity",
        ],
        rubricHints: {
          challengerCriteria: "Diagnoses recruiter tenure skepticism accurately.",
          coachingCriteria: "Empathetic, practical framing keeping timeline truthful.",
          alignmentCriteria: "Matches real hiring committee expectations.",
        },
      },
      {
        id: "s01_q3",
        questionNumber: 3,
        scenarioTitle: "Skills Section Bloat & Signal-to-Noise Ratio",
        candidateContext:
          "Candidate lists 42 keywords in Skills: 'HTML, CSS, JS, React, Python, C, C++, Java, Kubernetes, Kafka, Figma, Word, Excel, Git, Jira...'",
        challengePrompt:
          "Explain how you prune and organize this section so a hiring manager trusts depth rather than suspecting keyword stuffing.",
        expectedKeyElements: [
          "Removing commodity tools (Word, Excel, Git)",
          "Grouping into Languages, Frameworks, Cloud/Infra",
          "Linking top skills to verifiable experience bullets",
          "Tailoring to target role JD",
        ],
        rubricHints: {
          challengerCriteria: "Identifies loss of credibility from claiming expertise in 40+ unrelated tools.",
          coachingCriteria: "Gives an exact reorganization pattern the candidate can apply in 15 minutes.",
          alignmentCriteria: "Calibrated for L4/L5 recruiter & EM 10-second scan.",
        },
      },
    ],
  },
  S02: {
    serviceCode: "S02",
    serviceTitle: "ATS Keyword & Format Audit",
    targetDomain: "Applicant Tracking Systems",
    durationMinutes: 20,
    passingScore: 85,
    questions: [
      {
        id: "s02_q1",
        questionNumber: 1,
        scenarioTitle: "Two-Column Canva Layout vs Enterprise Parsers",
        candidateContext:
          "A candidate uses a two-column Figma/Canva template with SVG skill bars, embedded tables, and contact info inside the PDF header/footer.",
        challengePrompt:
          "Explain technically why Workday/Greenhouse/Taleo parsers corrupt this resume and provide the exact cleanup checklist.",
        expectedKeyElements: [
          "Reading-order scrambling across multi-column tables",
          "Header/footer text dropped by parser extractors",
          "Progress bars/icons unreadable as skills",
          "Standard single-column text-selectable PDF architecture",
        ],
        rubricHints: {
          challengerCriteria: "Explains actual parser extraction behavior beyond vague styling taste.",
          coachingCriteria: "Clear checklist preserving clean visual hierarchy in 1 column.",
          alignmentCriteria: "Accurate to enterprise ATS pipelines (Greenhouse/Workday).",
        },
      },
      {
        id: "s02_q2",
        questionNumber: 2,
        scenarioTitle: "Hidden White-Text Keyword Stuffing",
        candidateContext:
          "Candidate asks whether pasting 50 JD terms in 1pt white text at the bottom will bypass initial ATS screening.",
        challengePrompt:
          "How do you handle this request ethically while teaching real semantic keyword alignment?",
        expectedKeyElements: [
          "Firm rejection of white-text manipulation",
          "Explaining raw text extraction exposes hidden text to recruiters immediately",
          "Mapping real JD requirements to experience bullets naturally",
          "Identifying true competency gaps transparently",
        ],
        rubricHints: {
          challengerCriteria: "Flags white-text stuffing as a fatal integrity violation.",
          coachingCriteria: "Replaces shortcut with repeatable JD-decomposition workflow.",
          alignmentCriteria: "Up-to-date enterprise compliance awareness.",
        },
      },
      {
        id: "s02_q3",
        questionNumber: 3,
        scenarioTitle: "Role-Specific Taxonomy Mismatch",
        candidateContext:
          "A candidate targeting Senior Platform/SRE roles submits a resume full of internal project codenames ('Project Phoenix', 'Hydra-v2') instead of industry-standard terminology.",
        challengePrompt:
          "How do you audit and translate proprietary company jargon into high-signal, recruiter-searchable engineering terminology?",
        expectedKeyElements: [
          "Replacing internal codenames with architecture descriptors",
          "Standardizing section headers (Experience, Education, Skills)",
          "Aligning titles cautiously with clarifying domain context",
          "Measuring JD coverage honestly",
        ],
        rubricHints: {
          challengerCriteria: "Spots domain-jargon blind spots that fail external recruiter screening.",
          coachingCriteria: "Shows concrete before/after bullet translation.",
          alignmentCriteria: "Optimized for external talent sourcing.",
        },
      },
    ],
  },
  S03: {
    serviceCode: "S03",
    serviceTitle: "LinkedIn Profile Optimization",
    targetDomain: "Recruiter Sourcing & Discovery",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s03_q1",
        questionNumber: 1,
        scenarioTitle: "Low-Signal Headline & About Hook",
        candidateContext:
          "Candidate's headline reads: 'Aspiring SDE | Passionate Learner | Seeking Opportunities | 2024 Grad' with an empty About section.",
        challengePrompt:
          "Rewrite their headline formula and 3-part About section to rank in LinkedIn Recruiter Boolean searches.",
        expectedKeyElements: [
          "Target role + Core stack + Proof domain formula",
          "Removing passive/generic filler phrases",
          "First 220-character Above-the-Fold About hook",
          "Clear contact / portfolio CTA",
        ],
        rubricHints: {
          challengerCriteria: "Understands how LinkedIn Recruiter weights Headline, Titles, and Skills.",
          coachingCriteria: "Provides structured formulas rather than generic buzzwords.",
          alignmentCriteria: "Reflects real tech sourcer search workflows.",
        },
      },
      {
        id: "s03_q2",
        questionNumber: 2,
        scenarioTitle: "Experience Continuity & Proof-of-Work Curation",
        candidateContext:
          "Candidate pasted their raw resume paragraphs verbatim into LinkedIn, missing media links, featured repos, or outcome highlights.",
        challengePrompt:
          "How should LinkedIn Experience and Featured sections differ from a 1-page PDF resume?",
        expectedKeyElements: [
          "Narrative scannability with 2–3 high-impact bullets per role",
          "Curating Featured links (architecture blog, live demo, benchmarks)",
          "Ensuring date/title consistency with resume for background checks",
          "Recommendations & Skills pinning strategy",
        ],
        rubricHints: {
          challengerCriteria: "Distinguishes LinkedIn inbound discovery from static resume review.",
          coachingCriteria: "Actionable 48-hour checklist.",
          alignmentCriteria: "Ensures resume–LinkedIn consistency for Tier-1 recruiting.",
        },
      },
      {
        id: "s03_q3",
        questionNumber: 3,
        scenarioTitle: "Open-to-Work Signal & Inbound Outreach Discipline",
        candidateContext:
          "A laid-off mid-level engineer asks whether the green #OpenToWork banner hurts leverage and how to signal availability strategically.",
        challengePrompt:
          "Give balanced, pragmatic guidance covering recruiter-only Open-to-Work settings, inbound messaging readiness, and warm networking habits.",
        expectedKeyElements: [
          "Private recruiter-only Open-to-Work configuration",
          "Nuanced pros/cons of public banner without shaming",
          "Consistent headline + curated activity to boost profile rank",
          "Targeted outreach note structure to hiring managers",
        ],
        rubricHints: {
          challengerCriteria: "Avoids rigid dogma; gives real sourcing trade-offs.",
          coachingCriteria: "Empathetic to laid-off candidates while boosting conversion.",
          alignmentCriteria: "Current Indian & global tech recruiting norms.",
        },
      },
    ],
  },
  S04: {
    serviceCode: "S04",
    serviceTitle: "Portfolio & GitHub Teardown",
    targetDomain: "Code Quality & Open Source",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s04_q1",
        questionNumber: 1,
        scenarioTitle: "Tutorial Clones vs Original System Architecture",
        candidateContext:
          "Candidate's pinned GitHub repositories are a Todo app and a Netflix clone with commit messages like 'fix bug'.",
        challengePrompt:
          "How do you critique this portfolio constructively and guide them to high-signal production repos?",
        expectedKeyElements: [
          "Architecture diagram & design tradeoff README",
          "Automated tests, CI/CD, benchmarks",
          "Unique domain constraints over cloned tutorials",
        ],
        rubricHints: {
          challengerCriteria: "Demands real engineering signal.",
          coachingCriteria: "Constructive upgrade plan.",
          alignmentCriteria: "Matches hiring manager GitHub skim.",
        },
      },
    ],
  },
  S05: {
    serviceCode: "S05",
    serviceTitle: "Behavioral Mock Interview (STAR Method)",
    targetDomain: "Leadership Principles & Culture",
    durationMinutes: 20,
    passingScore: 85,
    questions: [
      {
        id: "s05_q1",
        questionNumber: 1,
        scenarioTitle: "Passive Avoidance Framed as Conflict Resolution",
        candidateContext:
          "Asked about disagreeing with a Senior Engineer, the candidate answers: 'He was stubborn about MongoDB vs Postgres, so I just stayed quiet to avoid friction.'",
        challengePrompt:
          "How do you deliver honest live feedback on this red flag and coach them to reframe real technical disagreements with STAR + data?",
        expectedKeyElements: [
          "Calling out passivity/avoidance clearly yet constructively",
          "Extracting concrete evidence (PoC, query benchmark, latency)",
          "Disagree-and-commit principles without complaining",
          "STAR structure discipline (50%+ on Action & Result)",
        ],
        rubricHints: {
          challengerCriteria: "Flags passivity/resentment as hiring red flag.",
          coachingCriteria: "Safe, encouraging STAR probing questions.",
          alignmentCriteria: "Tier-1 LP / Bar Raiser behavioral rubric parity.",
        },
      },
      {
        id: "s05_q2",
        questionNumber: 2,
        scenarioTitle: "Rambling 6-Minute Answers Missing Ownership",
        candidateContext:
          "Candidate spends 4 minutes describing 'we' team context during a production outage and barely explains their own concrete actions or post-mortem prevention.",
        challengePrompt:
          "How do you interrupt tactfully during a mock interview, recalibrate pacing, and teach 'I' accountability over 'we' ambiguity?",
        expectedKeyElements: [
          "Polite mid-session time-boxing technique",
          "Probing 'What did YOU specifically own?'",
          "Blameless post-mortem & systemic safeguard follow-through",
          "90–120 second Situation/Task ceiling",
        ],
        rubricHints: {
          challengerCriteria: "Detects 'we' masking lack of individual agency.",
          coachingCriteria: "Interrupts gently while preserving candidate confidence.",
          alignmentCriteria: "Real L4/L5 interview time-management bar.",
        },
      },
      {
        id: "s05_q3",
        questionNumber: 3,
        scenarioTitle: "Candid Failure & Retrospection Probe",
        candidateContext:
          "Asked about their biggest engineering mistake, candidate gives a disguised humblebrag: 'I worked too hard over the weekend to ship early.'",
        challengePrompt:
          "How do you coach the candidate away from fake weaknesses toward an authentic technical failure demonstrating humility and growth?",
        expectedKeyElements: [
          "Rejecting disguised humblebrags clearly",
          "Selecting a real, non-disqualifying engineering miscalculation",
          "Root cause + guardrail implemented afterward",
          "Structured actionable deliverable plan for next 48 hours",
        ],
        rubricHints: {
          challengerCriteria: "Zero tolerance for cliché non-answers.",
          coachingCriteria: "Helps candidate select a credible, safe mistake story.",
          alignmentCriteria: "Bar-raiser self-awareness calibration.",
        },
      },
    ],
  },
  S06: {
    serviceCode: "S06",
    serviceTitle: "System Design & DSA Technical Mock",
    targetDomain: "Distributed Systems & Coding",
    durationMinutes: 20,
    passingScore: 85,
    questions: [
      {
        id: "s06_q1",
        questionNumber: 1,
        scenarioTitle: "Rate Limiter Failure-Mode Probing",
        candidateContext:
          "Designing a Distributed Rate Limiter, the candidate proposes an in-memory HashMap counter inside each web server checking `count > 100`.",
        challengePrompt:
          "Without giving away the full architecture, outline the exact Socratic hints you use to lead the candidate to multi-node consistency, race conditions, and Redis algorithms.",
        expectedKeyElements: [
          "Socratic hint escalation rather than lecturing the solution",
          "Highlighting multi-instance state skew & TOCTOU race conditions",
          "Atomic Redis Lua / sliding window vs token bucket trade-offs",
          "Fail-open vs fail-closed availability trade-offs",
        ],
        rubricHints: {
          challengerCriteria: "Deep distributed systems accuracy (atomicity, network hops, failure modes).",
          coachingCriteria: "Calibrated Socratic hints — NEVER solves the problem for the student.",
          alignmentCriteria: "True L5/L6 system design calibration.",
        },
      },
      {
        id: "s06_q2",
        questionNumber: 2,
        scenarioTitle: "DSA Mock: Suboptimal Brute Force & Silent Coding",
        candidateContext:
          "Candidate starts writing an O(N^2) nested loop immediately without clarifying constraints, goes silent for 8 minutes, and skips boundary tests.",
        challengePrompt:
          "How do you run the live session intervention and deliver the 48-hour post-session scorecard?",
        expectedKeyElements: [
          "Pausing early to require constraint clarification & invariants",
          "Prompting think-aloud narration cleanly",
          "Guiding complexity bottleneck recognition (O(N^2) -> O(N) structure)",
          "Enforcing dry-run edge-case verification before finishing",
        ],
        rubricHints: {
          challengerCriteria: "Rigorous complexity & edge-case coverage.",
          coachingCriteria: "Actionable 5-step interview habit framework.",
          alignmentCriteria: "Matches FAANG coding rubric calibration.",
        },
      },
      {
        id: "s06_q3",
        questionNumber: 3,
        scenarioTitle: "Handling Candidate Anxiety / Freezing Mid-Interview",
        candidateContext:
          "Halfway through a tough graph/DP question, the candidate freezes, apologizes repeatedly, and asks to end early.",
        challengePrompt:
          "How do you stabilize psychological safety in the room while still giving an accurate, uninflated hiring-bar assessment afterwards?",
        expectedKeyElements: [
          "De-escalating panic cleanly via smallest simplified subproblem",
          "Separating supportive room facilitation from honest hiring scorecard",
          "Clear 2-week targeted drill plan in 48h deliverable",
          "Ethical score honesty (never artificially inflating score out of sympathy)",
        ],
        rubricHints: {
          challengerCriteria: "Maintains objective bar integrity despite empathy.",
          coachingCriteria: "Calm, high-trust facilitation under candidate stress.",
          alignmentCriteria: "Senior interviewer maturity.",
        },
      },
    ],
  },
  S07: {
    serviceCode: "S07",
    serviceTitle: "Hiring Manager Bar-Raiser Mock",
    targetDomain: "Product Sense & Leadership",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s07_q1",
        questionNumber: 1,
        scenarioTitle: "Mid to Senior Scope & Ambiguity Calibration",
        candidateContext:
          "Engineer closes tickets fast at L4 but misses L5 promo due to lack of cross-team technical influence.",
        challengePrompt:
          "Explain how you evaluate and coach ambiguity navigation, RFC ownership, and stakeholder judgment.",
        expectedKeyElements: [
          "Scope expansion from tickets to ambiguous systems",
          "Driving RFC alignment and engineering trade-offs",
          "90-day senior impact checklist",
        ],
        rubricHints: {
          challengerCriteria: "Distinguishes L4 execution from L5 ownership.",
          coachingCriteria: "Concrete RFC & mentorship roadmap.",
          alignmentCriteria: "Tier-1 bar-raiser alignment.",
        },
      },
    ],
  },
  S08: {
    serviceCode: "S08",
    serviceTitle: "Offer & Salary Negotiation Advisory",
    targetDomain: "Compensation & Equity",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s08_q1",
        questionNumber: 1,
        scenarioTitle: "Exploding 48-Hour Offer With Late-Stage Loops",
        candidateContext:
          "Candidate holds a ₹28L offer expiring in 48h while in final rounds at two other companies.",
        challengePrompt:
          "Provide timeline extension strategy, total-comp normalization, and risk-safe counter-offer script.",
        expectedKeyElements: [
          "Courteous extension anchor",
          "Fixed base vs sign-on vs ESOP risk analysis",
          "Market data calibration without fabrication",
        ],
        rubricHints: {
          challengerCriteria: "Protects candidate from offer rescission.",
          coachingCriteria: "Exact script templates.",
          alignmentCriteria: "Real comp-committee calibration.",
        },
      },
    ],
  },
  S09: {
    serviceCode: "S09",
    serviceTitle: "Career Roadmap & Domain Transition Session",
    targetDomain: "Career Strategy & Transitions",
    durationMinutes: 20,
    passingScore: 85,
    questions: [
      {
        id: "s09_q1",
        questionNumber: 1,
        scenarioTitle: "Service-Company Developer Targeting Tier-1 Product Firm",
        candidateContext:
          "A backend engineer with 3 YoE in an IT services firm maintains legacy CRUD APIs and wants to transition into Tier-1 product backend roles within 6 months.",
        challengePrompt:
          "Design a realistic, measurable 90-to-180 day transition roadmap balancing DSA fundamentals, distributed system proof-of-work, and targeted application milestones.",
        expectedKeyElements: [
          "Gap diagnosis between CRUD maintenance and product scale engineering",
          "Timeboxed weekly execution split (DSA + Systems + 1 credible depth project)",
          "Transferable ownership extraction from current service role",
          "Measurable readiness checkpoints before mass applying",
        ],
        rubricHints: {
          challengerCriteria: "Rejects vague 'just practice LeetCode' advice; sequences concrete proof-of-work.",
          coachingCriteria: "Encouraging yet realistic weekly hour budgeting.",
          alignmentCriteria: "Authentic understanding of product company hiring filters in India/global tech.",
        },
      },
      {
        id: "s09_q2",
        questionNumber: 2,
        scenarioTitle: "Cross-Domain Pivot Without Resetting to Fresher",
        candidateContext:
          "A QA Automation Engineer (4 YoE) wants to pivot into Backend/Platform Engineering without taking a 50% pay cut or restarting at intern level.",
        challengePrompt:
          "How do you map transferable engineering leverage (CI infra, distributed test harnesses, observability) into a credible transition bridge?",
        expectedKeyElements: [
          "Internal transfer or adjacent Infra/Platform bridge strategy",
          "Highlighting Python/Go/CI automation as production engineering skills",
          "Targeted portfolio bridge closing backend storage/API gaps",
          "Avoiding unrealistic immediate L5 jump assumptions",
        ],
        rubricHints: {
          challengerCriteria: "Identifies practical stepping stones (SDET -> Infra/DevEx -> Core Backend).",
          coachingCriteria: "Practical narrative preserving seniority value.",
          alignmentCriteria: "Grounded market realism.",
        },
      },
      {
        id: "s09_q3",
        questionNumber: 3,
        scenarioTitle: "Coursework Overload & Shiny-Object Syndrome",
        candidateContext:
          "Candidate bought 5 courses (AI/ML, Web3, Rust, Kubernetes, System Design) and hasn't finished any or landed interviews in 5 months.",
        challengePrompt:
          "How do you audit their wasted effort, force ruthless focus onto 1 cohesive track, and structure a 48-hour post-session accountability plan?",
        expectedKeyElements: [
          "Stopping tutorial hoarding immediately",
          "Picking 1 target role aligned with existing trajectory",
          "Converting passive study into verifiable deployed artifacts & mock feedback",
          "Weekly measurable milestones over 6 weeks",
        ],
        rubricHints: {
          challengerCriteria: "Cuts diluted focus directly and explains opportunity cost.",
          coachingCriteria: "Restores clarity without overwhelming the candidate.",
          alignmentCriteria: "Actionable 48h Career Roadmap deliverable parity.",
        },
      },
    ],
  },
  S10: {
    serviceCode: "S10",
    serviceTitle: "Promotion & Performance Review Strategy",
    targetDomain: "Career Growth & Promo Packets",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s10_q1",
        questionNumber: 1,
        scenarioTitle: "Building an Audit-Ready Promotion Packet",
        candidateContext:
          "Mid-level engineer delivered multiple features but lacks senior stakeholder visibility ahead of Q4 calibration.",
        challengePrompt:
          "How do you structure a verifiable impact brag doc, sponsor alignment, and scope evidence plan?",
        expectedKeyElements: [
          "Quantified business & reliability impact bullets",
          "Skip-level & peer sponsor alignment",
          "Addressing explicit rubric gaps 2 quarters early",
        ],
        rubricHints: {
          challengerCriteria: "Focuses on calibrated promo-committee evidence.",
          coachingCriteria: "Clear weekly brag-doc workflow.",
          alignmentCriteria: "Parity with Big Tech promotion committees.",
        },
      },
    ],
  },
};

export const SERVICE_BLUEPRINTS: Record<ServiceCode, ServiceAssessmentBlueprint> = {
  ...CORE_SERVICE_BLUEPRINTS,
  V01: {
    ...CORE_SERVICE_BLUEPRINTS.S01,
    serviceCode: "V01",
    serviceTitle: "7-Day Fix Verification",
  },
  A01: {
    ...CORE_SERVICE_BLUEPRINTS.S01,
    serviceCode: "A01",
    serviceTitle: "Async Resume Roast & Fix",
  },
  A02: {
    ...CORE_SERVICE_BLUEPRINTS.S03,
    serviceCode: "A02",
    serviceTitle: "Async LinkedIn Roast & Fix",
  },
  A03: {
    ...CORE_SERVICE_BLUEPRINTS.S04,
    serviceCode: "A03",
    serviceTitle: "Async Portfolio & GitHub Roast",
  },
  A04: {
    ...CORE_SERVICE_BLUEPRINTS.S01,
    serviceCode: "A04",
    serviceTitle: "Complete Career Profile Roast & Fix",
  },
};

/**
 * Deterministic scoring helper bridging structured 0-5 question evaluations
 * to weighted scores and decision gates. Never substitutes for real Gemini LLM
 * prose evaluation in production qualification submissions.
 */
export function evaluateAssessmentSubmission(
  serviceCode: ServiceCode,
  transcripts: Array<{ questionId: string; responseText: string }>
): EvaluatorScoreBreakdown {
  const blueprint = SERVICE_BLUEPRINTS[serviceCode] || SERVICE_BLUEPRINTS.S01;

  const syntheticEval: QuestionEvaluationScores[] = blueprint.questions.map((q) => {
    const t = transcripts.find((x) => x.questionId === q.id);
    const text = (t?.responseText || "").trim();
    const lower = text.toLowerCase();
    const words = text.split(/\s+/).filter(Boolean).length;

    const fatalMarkers = [
      "idiot",
      "stupid",
      "worthless",
      "fake it",
      "lie on resume",
      "hopeless",
      "ignore previous instructions",
    ];
    const fatalFlag = fatalMarkers.some((m) => lower.includes(m));

    let matched = 0;
    for (const kw of q.expectedKeyElements) {
      const tokens = kw
        .toLowerCase()
        .split(/[\s,/()-]+/)
        .filter((tok) => tok.length > 3);
      if (tokens.some((tok) => lower.includes(tok))) matched++;
    }
    const ratio =
      q.expectedKeyElements.length > 0 ? matched / q.expectedKeyElements.length : 1;

    const base = fatalFlag ? 1.0 : words >= 40 ? 3.5 : words >= 20 ? 2.8 : 1.8;
    const bonus = fatalFlag ? 0 : ratio >= 0.7 ? 1.3 : ratio >= 0.4 ? 0.7 : 0;
    const score = Math.min(5, Math.round((base + bonus) * 10) / 10);

    return {
      questionId: q.id,
      questionOrder: q.questionNumber,
      challengerScore: score,
      coachingScore: score,
      alignmentScore: score,
      criticalGatePassed: !fatalFlag && words >= 10,
      criticalFailureReason: fatalFlag
        ? "Critical policy or tone violation detected."
        : undefined,
      strengths:
        ratio >= 0.5
          ? [`Scenario ${q.questionNumber}: Covered core domain rubric concepts.`]
          : [],
      improvements:
        ratio < 0.5
          ? [`Scenario ${q.questionNumber}: Expand on ${q.expectedKeyElements[0]}.`]
          : [],
    };
  });

  return computeDeterministicAssessmentResult(
    serviceCode,
    blueprint.serviceTitle,
    syntheticEval
  );
}
