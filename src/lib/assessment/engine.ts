/**
 * DreamX AI Service Qualification Interview Engine
 * Blueprint §Pillar 2: Tri-Evaluator Service Qualification Model
 *
 * Evaluators:
 * 1. The Challenger (Weight: 40%) - Technical depth, edge cases, flaw detection
 * 2. The Coaching Evaluator (Weight: 35%) - Pedagogical clarity, empathy, actionable framing
 * 3. The Professional Alignment Evaluator (Weight: 25%) - Tier-1 hiring bar parity, realistic rubric adherence
 *
 * Deterministic formula:
 * Score = ( (s_challenger / 5 * 0.40) + (s_coaching / 5 * 0.35) + (s_alignment / 5 * 0.25) ) * 100
 *
 * Decision Gate:
 * >= 85: Auto-Approved (Passed)
 * 70 - 84: Routed to Human Trust Desk (Review Required)
 * < 70: Failed with 7-Day Retake Cooldown
 */

import type { ServiceCode } from "@/lib/supabase/types";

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
  challengerScore: number; // 0 to 5
  coachingScore: number;   // 0 to 5
  alignmentScore: number;  // 0 to 5
  totalScore: number;      // 0 to 100
  criticalGatesPassed: boolean;
  status: "passed" | "review_required" | "failed" | "retake_allowed";
  feedback: {
    challengerFeedback: string;
    coachingFeedback: string;
    alignmentFeedback: string;
    overallSummary: string;
    strengths: string[];
    improvements: string[];
  };
}

export const SERVICE_BLUEPRINTS: Record<ServiceCode, ServiceAssessmentBlueprint> = {
  S01: {
    serviceCode: "S01",
    serviceTitle: "Resume Line-by-Line Teardown",
    targetDomain: "Profile Polish & ATS",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s01_q1",
        questionNumber: 1,
        scenarioTitle: "Vague Engineering Impact Bullets",
        candidateContext: "A Backend Engineer (2 YoE) submits a resume with: 'Worked on payment microservice integration using Go and Docker' and 'Fixed critical bugs in production database'.",
        challengePrompt: "How do you guide this candidate to restructure these bullet points into high-conversion XYZ/STAR impact statements suitable for a Tier-1 product company like Uber or Swiggy?",
        expectedKeyElements: ["Google XYZ format (Accomplished [X] as measured by [Y] by doing [Z])", "Quantified business metrics (e.g. latency, throughput, error rate, GMV)", "Ownership level & system architectural scope", "Action verbs"],
        rubricHints: {
          challengerCriteria: "Insists on concrete metrics (p99 latency, RPS, concurrency) rather than surface-level rewording.",
          coachingCriteria: "Provides constructive, step-by-step questions to help candidate unearth their actual metrics without fabricating data.",
          alignmentCriteria: "Reflects Tier-1 Staff/L5 engineering hiring bar expectations for resume screening.",
        },
      },
      {
        id: "s01_q2",
        questionNumber: 2,
        scenarioTitle: "Non-Linear Career & Gap Explanation",
        candidateContext: "A candidate took an 8-month sabbatical for family reasons and has 3 disparate short stints (<9 months each) at early-stage startups.",
        challengePrompt: "How do you advise the candidate to present this career history honestly on a 1-page resume without triggering recruiter rejection filters?",
        expectedKeyElements: ["Single page density", "Grouping startup contracts or consulting under one umbrella", "Brief professional sabbatical framing", "Highlighting technical depth over chronological gaps"],
        rubricHints: {
          challengerCriteria: "Identifies the risk of appearing as a flight risk or low-commitment candidate.",
          coachingCriteria: "Empathetic framing that validates life circumstances while maintaining extreme professionalism.",
          alignmentCriteria: "Accurately represents how corporate recruiting teams and hiring managers evaluate tenure stability.",
        },
      },
      {
        id: "s01_q3",
        questionNumber: 3,
        scenarioTitle: "Technical Skills Section Clutter",
        candidateContext: "A candidate lists 42 technologies in their skills block: 'HTML, CSS, JS, React, Python, C, C++, Java, Kubernetes, Kafka, Figma, Docker, AWS, Git, Word, Excel, Linux, Agile, Jira...'",
        challengePrompt: "Explain the critical feedback you deliver regarding signal-to-noise ratio and recruiter parser penalties for over-bloated skills sections.",
        expectedKeyElements: ["Parser keyword cannibalization", "Categorization (Languages, Frameworks, Cloud & Distributed Systems)", "Pruning foundational tools (Word, Git, Agile)", "Alignment with target role"],
        rubricHints: {
          challengerCriteria: "Understands recruiter skepticism when juniors list 40+ technologies.",
          coachingCriteria: "Gives clear categorization template (Languages | Frameworks | Distributed Systems & Infra).",
          alignmentCriteria: "Meets Tier-1 recruiter expectation of focused, domain-authentic technical depth.",
        },
      },
    ],
  },
  S02: {
    serviceCode: "S02",
    serviceTitle: "ATS Keyword & Format Audit",
    targetDomain: "Applicant Tracking Systems",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s02_q1",
        questionNumber: 1,
        scenarioTitle: "Multi-Column Formatting vs ATS Parsers",
        candidateContext: "A candidate sends a Canva two-column resume with tables, icons, progress bars, and header/footer contact details.",
        challengePrompt: "Explain why modern ATS parsers (Workday, Greenhouse, Taleo) choke on this format and how you coach them to migrate to single-column ATS-compliant layouts without looking bland.",
        expectedKeyElements: ["Parsing order corruption across column boundaries", "Header/footer text dropouts", "Progress bar unparseability", "Semantic Markdown/LaTeX single-column structure"],
        rubricHints: {
          challengerCriteria: "Deep technical comprehension of text extraction algorithms (pdftotext, OCR vs text streams).",
          coachingCriteria: "Actionable migration path without demoralizing candidate's aesthetic design effort.",
          alignmentCriteria: "Practical knowledge of Greenhouse/Workday enterprise ATS behavior.",
        },
      },
      {
        id: "s02_q2",
        questionNumber: 2,
        scenarioTitle: "Semantic Keyword Match without Keyword Stuffing",
        candidateContext: "Candidate asks if they should put invisible white text keywords in the footer to get a 100% ATS score for a Senior SRE job.",
        challengePrompt: "How do you explain the fatal consequences of white-text hacks and teach legitimate contextual semantic alignment with the Job Description?",
        expectedKeyElements: ["Parser plaintext flattening exposes white text immediately", "Instant blacklisting by talent operations", "Natural embedding of keywords in impact context", "Synthesizing core competencies"],
        rubricHints: {
          challengerCriteria: "Clearly flags fraudulent tactics as catastrophic fatal violations.",
          coachingCriteria: "Guides candidate on how to dissect a Job Description into core competencies and mirror phrasing naturally.",
          alignmentCriteria: "Strict adherence to enterprise hiring ethics.",
        },
      },
    ],
  },
  S03: {
    serviceCode: "S03",
    serviceTitle: "LinkedIn Profile Optimization",
    targetDomain: "Recruiter Discovery & Sourcing",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s03_q1",
        questionNumber: 1,
        scenarioTitle: "Headline & Boolean Search Optimization",
        candidateContext: "Candidate's headline is currently: 'Aspiring Software Developer | Passionate Learner | Open to Work | CSE 2024'. They receive zero recruiter InMails.",
        challengePrompt: "How do you rewrite their headline and optimize their 'About' section so they rank in top recruiter LinkedIn Recruiter Boolean searches for Junior/Mid Backend roles?",
        expectedKeyElements: ["Eliminating generic fluff ('Aspiring', 'Passionate')", "Target role title + Primary tech stack + Core engineering domain", "First 3 lines of About section hook", "Strategic keyword density"],
        rubricHints: {
          challengerCriteria: "Understands LinkedIn Recruiter search algorithms, Boolean weighting, and SEO indexing.",
          coachingCriteria: "Gives 2-3 tailored options that maintain the candidate's authentic voice.",
          alignmentCriteria: "Matches recruiter sourcing behavior for Tier-1 technology companies.",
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
        candidateContext: "Candidate's pinned GitHub repositories are a Todo app, a Netflix clone, and a Spotify clone copied straight from YouTube tutorials with standard commits like 'first commit' and 'fixed bug'.",
        challengePrompt: "How do you critique this portfolio constructively and guide them to build 1 or 2 high-signal, production-grade systems that impress Senior/Staff engineering interviewers?",
        expectedKeyElements: ["Differentiating clones from authentic engineering problem-solving", "Adding comprehensive architecture diagrams & benchmarks in README", "CI/CD pipelines, Docker, tests, and deployed live links", "Meaningful git commit history"],
        rubricHints: {
          challengerCriteria: "Demands realistic distributed architecture, tests, error handling, and performance considerations.",
          coachingCriteria: "Encouraging guidance that turns existing clone code into hardened production systems.",
          alignmentCriteria: "Evaluates projects from the lens of a Tier-1 hiring manager reviewing GitHub links.",
        },
      },
    ],
  },
  S05: {
    serviceCode: "S05",
    serviceTitle: "Behavioral STAR Framework Mock",
    targetDomain: "Leadership Principles & Culture",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s05_q1",
        questionNumber: 1,
        scenarioTitle: "Handling Technical Disagreement with Tech Lead",
        candidateContext: "When asked: 'Tell me about a time you disagreed with a senior engineer or architect', the candidate answers: 'We argued about MongoDB vs Postgres. He was stubborn, so I just did what he said to avoid conflict.'",
        challengePrompt: "Provide your real-time feedback to this candidate. How do you help them re-frame this experience using STAR, data-driven disagreement, and constructive disagree-and-commit principles?",
        expectedKeyElements: ["Constructive framing of conflict as technical debate, not personal clash", "Using benchmarks/PoCs to evaluate tradeoffs", "Amazon LP Disagree and Commit / Google collaborative problem-solving", "Ownership and professional maturity"],
        rubricHints: {
          challengerCriteria: "Flags the candidate's current answer as a major red flag (passive-aggressive, unassertive, or resentful).",
          coachingCriteria: "Teaches the candidate how to structure the Situation, Task, Action (evidence-based), and Result positively.",
          alignmentCriteria: "Meets Tier-1 Staff/Bar Raiser standards for behavioral evaluation.",
        },
      },
      {
        id: "s05_q2",
        questionNumber: 2,
        scenarioTitle: "Ownership and Production Outage Accountability",
        candidateContext: "Candidate describes an incident: 'A teammate merged bad code that took down production on Friday night. I wasn't on call, but management asked everyone to join the bridge.'",
        challengePrompt: "How do you guide the candidate to showcase extreme ownership, blameless post-mortem culture, and preventative systems rather than shifting blame?",
        expectedKeyElements: ["Blameless root cause culture", "Personal initiative during outages", "Post-mortem remediation & automated safeguards", "Preventative monitoring"],
        rubricHints: {
          challengerCriteria: "Detects blame-shifting and low ownership signals.",
          coachingCriteria: "Guides the candidate to spotlight their collaborative contribution during resolution.",
          alignmentCriteria: "Aligns with Google/Meta post-mortem and operational ownership standards.",
        },
      },
    ],
  },
  S06: {
    serviceCode: "S06",
    serviceTitle: "Technical Mock Interview & Systems",
    targetDomain: "Distributed Systems & Algorithms",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s06_q1",
        questionNumber: 1,
        scenarioTitle: "Evaluating System Design Candidate Bottleneck Analysis",
        candidateContext: "In a 'Design a Distributed Rate Limiter' mock, candidate suggests: 'I will put an in-memory counter variable on each application server and check if count > 100.'",
        challengePrompt: "How do you probe this response to teach distributed concurrency, race conditions, cluster consistency, and Redis token bucket/sliding window algorithms?",
        expectedKeyElements: ["Identifying failure mode: cluster desynchronization across multi-instance nodes", "Race condition analysis (GET then SET vs atomic Redis scripts)", "Sliding window log vs Token Bucket tradeoffs", "Local caching with periodic sync for ultra-low latency"],
        rubricHints: {
          challengerCriteria: "Rigorous distributed systems knowledge (atomicity, Redis Lua scripts, memory vs network overhead).",
          coachingCriteria: "Socratic questioning that leads the candidate to discover their own system bottleneck.",
          alignmentCriteria: "True L5/Staff bar raiser system design evaluation.",
        },
      },
      {
        id: "s06_q2",
        questionNumber: 2,
        scenarioTitle: "Coding Interview Time-Complexity & Edge Case Feedback",
        candidateContext: "Candidate writes an O(N^2) solution with nested loops for an array problem that has an O(N) hashmap or two-pointer approach, and fails to handle empty inputs or integer overflow.",
        challengePrompt: "How do you provide structured feedback on code quality, testing habits, time/space complexity communication, and optimal problem-solving during a live 60-minute interview?",
        expectedKeyElements: ["Clarifying questions before coding", "Writing edge case test inputs first", "Analyzing time/space bottlenecks proactively", "Refactoring cleanly with production readability"],
        rubricHints: {
          challengerCriteria: "Precise computational complexity analysis and edge case rigor.",
          coachingCriteria: "Empowers candidate with a repeatable 5-step live interview framework.",
          alignmentCriteria: "Directly mirrors FAANG coding interview calibration rubrics.",
        },
      },
    ],
  },
  S07: {
    serviceCode: "S07",
    serviceTitle: "Career Acceleration Roadmap",
    targetDomain: "Career Progression & Staff+ Track",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s07_q1",
        questionNumber: 1,
        scenarioTitle: "Transitioning from Mid-Level (L4) to Senior (L5)",
        candidateContext: "An engineer with 3 YoE says: 'I close all my assigned Jira tickets faster than anyone else on my team, but my manager says I am not ready for Senior Engineer yet.'",
        challengePrompt: "How do you explain the fundamental paradigm shift from task execution (L4) to ambiguity resolution, system scope, and technical influence (L5)?",
        expectedKeyElements: ["Execution vs Scope & Ambiguity", "Driving cross-functional RFCs and design reviews", "Mentoring juniors and lifting team velocity", "Business impact vs line count"],
        rubricHints: {
          challengerCriteria: "Clearly explains the difference between senior technical leadership and junior ticket grinding.",
          coachingCriteria: "Provides an actionable 90-day plan: identifying unowned team bottlenecks, proposing an RFC, and building peer consensus.",
          alignmentCriteria: "Accurate calibration with Google L5 / Meta E5 / Amazon SDE III promotion rubrics.",
        },
      },
    ],
  },
  S08: {
    serviceCode: "S08",
    serviceTitle: "Salary Negotiation & Offer Advisory",
    targetDomain: "Compensation & Equity",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s08_q1",
        questionNumber: 1,
        scenarioTitle: "Handling Exploding Offers and Recruiter Lowballs",
        candidateContext: "Candidate receives an initial offer of ₹28L CTC with a 48-hour exploding deadline from a Tier-1 fintech, while still in final rounds with two other top companies.",
        challengePrompt: "What step-by-step negotiation strategy and exact email scripts do you provide to extend the deadline and anchor compensation to market top-of-band without getting the offer rescinded?",
        expectedKeyElements: ["Respectful professional deadline extension request", "Leveraging competing interview stages without arrogance", "Splitting Fixed Base vs Joining Bonus vs ESOP vesting schedule", "Understanding market bands (levels.fyi calibration)"],
        rubricHints: {
          challengerCriteria: "Protects candidate from common negotiation blunders that risk offer revocation.",
          coachingCriteria: "Provides exact scripts and confident psychological reframing.",
          alignmentCriteria: "Understands enterprise HR compensation committee bandwidth and bonus flexibility.",
        },
      },
    ],
  },
  S09: {
    serviceCode: "S09",
    serviceTitle: "1:1 Strategic Leadership Advisory",
    targetDomain: "Engineering Management & Leadership",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s09_q1",
        questionNumber: 1,
        scenarioTitle: "Managing Underperformance and Technical Debt",
        candidateContext: "A newly minted Engineering Manager is facing pushback from a senior engineer who writes unreviewed code, resists automated tests, and creates toxic team friction.",
        challengePrompt: "How do you advise this EM to handle this situation with psychological safety, clear performance expectations, and documentation for HR if needed?",
        expectedKeyElements: ["Direct private 1:1 conversation focusing on behavior & impact, not personality", "Clear measurable quality standards (code review, CI coverage)", "Documenting expectations and feedback timeline", "Protecting team psychological safety"],
        rubricHints: {
          challengerCriteria: "Addresses toxic team contagion and operational risks.",
          coachingCriteria: "Provides empathetic managerial frameworks for coaching or managing out.",
          alignmentCriteria: "Sound engineering management practices at scaled tech firms.",
        },
      },
    ],
  },
  S10: {
    serviceCode: "S10",
    serviceTitle: "Complete Career Diagnostic Bundle",
    targetDomain: "Holistic Diagnostic & Roadmap",
    durationMinutes: 15,
    passingScore: 85,
    questions: [
      {
        id: "s10_q1",
        questionNumber: 1,
        scenarioTitle: "Holistic 8-Dimension Candidate Triage",
        candidateContext: "A candidate has failed 6 consecutive final-round interviews across different companies without knowing why: is it coding, system design, behavioral, or resume mismatch?",
        challengePrompt: "How do you conduct a structured 90-minute holistic diagnosis to pinpoint the candidate's exact failure mode and generate a prioritized 6-week turnaround plan?",
        expectedKeyElements: ["Systematic dimension breakdown (Code, Architecture, Communication, Alignment, Pedigree)", "Post-interview feedback reverse-engineering", "Prioritized high-ROI interventions", "Structured 6-week turnaround calendar"],
        rubricHints: {
          challengerCriteria: "Avoids generic advice; demands rigorous root cause diagnosis of interview rejections.",
          coachingCriteria: "Restores candidate confidence with a structured, clear action plan.",
          alignmentCriteria: "Institutional level diagnosis aligned with DreamX 8-dimension readiness model.",
        },
      },
    ],
  },
};

/**
 * Deterministic Evaluator Scoring Function
 * Analyzes candidate answers against the blueprint rubrics and generates
 * weighted multi-evaluator score (0 to 100), critical flags check, and structured feedback.
 */
export function evaluateAssessmentSubmission(
  serviceCode: ServiceCode,
  transcripts: Array<{ questionId: string; responseText: string }>
): EvaluatorScoreBreakdown {
  const blueprint = SERVICE_BLUEPRINTS[serviceCode] || SERVICE_BLUEPRINTS.S01;

  let totalChallengerSum = 0;
  let totalCoachingSum = 0;
  let totalAlignmentSum = 0;
  let totalQuestionsEvaluated = 0;

  const strengths: string[] = [];
  const improvements: string[] = [];
  let fatalFlagFound = false;

  for (const q of blueprint.questions) {
    const userAns = transcripts.find((t) => t.questionId === q.id)?.responseText || "";
    const wordCount = userAns.trim().split(/\s+/).filter(Boolean).length;
    const lower = userAns.toLowerCase();

    // Question-level deterministic scoring (0 to 5)
    let qChallenger = 2.0;
    let qCoaching = 2.5;
    let qAlignment = 2.5;

    // Word count & depth checks
    if (wordCount < 20) {
      qChallenger = 1.0;
      qCoaching = 1.0;
      qAlignment = 1.0;
      improvements.push(`Question ${q.questionNumber}: Response too brief (${wordCount} words). Elaborate with concrete examples.`);
    } else if (wordCount >= 60) {
      qChallenger += 1.0;
      qCoaching += 1.0;
      qAlignment += 1.0;
    }

    if (wordCount >= 120) {
      qChallenger += 0.5;
      qCoaching += 0.5;
      qAlignment += 0.5;
    }

    // Key elements matching
    let matchedKeywords = 0;
    for (const kw of q.expectedKeyElements) {
      const kwLower = kw.toLowerCase();
      const tokens = kwLower.split(/[\s,()\/]+/).filter((t) => t.length > 3);
      const hasMatch = tokens.some((token) => lower.includes(token));
      if (hasMatch) {
        matchedKeywords++;
      }
    }

    const matchRatio = q.expectedKeyElements.length > 0 ? matchedKeywords / q.expectedKeyElements.length : 1;
    if (matchRatio >= 0.75) {
      qChallenger = Math.min(5.0, qChallenger + 1.5);
      qAlignment = Math.min(5.0, qAlignment + 1.0);
      strengths.push(`Question ${q.questionNumber}: Strong technical breadth and thorough coverage of key domain parameters.`);
    } else if (matchRatio >= 0.4) {
      qChallenger = Math.min(5.0, qChallenger + 0.5);
      strengths.push(`Question ${q.questionNumber}: Good fundamental coverage of core mentoring requirements.`);
    } else {
      improvements.push(`Question ${q.questionNumber}: Missing key technical dimensions like ${q.expectedKeyElements[0]}.`);
    }

    // Tone & constructive coaching markers
    const constructiveMarkers = ["guide", "framework", "step", "example", "constructive", "actionable", "metric", "measure", "help", "coach", "collaborat", "practice"];
    const matchConstructive = constructiveMarkers.filter((m) => lower.includes(m)).length;
    if (matchConstructive >= 3) {
      qCoaching = Math.min(5.0, qCoaching + 1.0);
    }

    // Fatal flag check (rude, derogatory, unethical, or non-actionable dismissals)
    const fatalMarkers = ["idiot", "stupid", "worthless", "fake it", "lie on resume", "give up", "hopeless", "waste of time"];
    if (fatalMarkers.some((m) => lower.includes(m))) {
      fatalFlagFound = true;
      qChallenger = 1.0;
      qCoaching = 1.0;
      qAlignment = 1.0;
      improvements.push(`Fatal Flag: Unprofessional language or unethical guidance detected.`);
    }

    totalChallengerSum += qChallenger;
    totalCoachingSum += qCoaching;
    totalAlignmentSum += qAlignment;
    totalQuestionsEvaluated++;
  }

  const avgChallenger = totalQuestionsEvaluated > 0 ? totalChallengerSum / totalQuestionsEvaluated : 3;
  const avgCoaching = totalQuestionsEvaluated > 0 ? totalCoachingSum / totalQuestionsEvaluated : 3;
  const avgAlignment = totalQuestionsEvaluated > 0 ? totalAlignmentSum / totalQuestionsEvaluated : 3;

  // Formula: Score = ( (Challenger/5 * 0.40) + (Coaching/5 * 0.35) + (Alignment/5 * 0.25) ) * 100
  let calculatedScore =
    ((avgChallenger / 5.0) * 0.4 + (avgCoaching / 5.0) * 0.35 + (avgAlignment / 5.0) * 0.25) * 100;

  calculatedScore = Math.max(0, Math.min(100, Math.round(calculatedScore * 10) / 10));

  const criticalGatesPassed = !fatalFlagFound && calculatedScore >= 70;

  let status: "passed" | "review_required" | "failed" | "retake_allowed" = "retake_allowed";
  if (calculatedScore >= 85 && criticalGatesPassed) {
    status = "passed";
  } else if (calculatedScore >= 70 && criticalGatesPassed) {
    status = "review_required";
  } else {
    status = "retake_allowed";
  }

  if (strengths.length === 0) {
    strengths.push("Clear communication style and willing engagement with scenario challenges.");
  }
  if (improvements.length === 0) {
    improvements.push("Continue incorporating real-world production metrics and SLAs in student teardowns.");
  }

  return {
    challengerScore: Math.round(avgChallenger * 10) / 10,
    coachingScore: Math.round(avgCoaching * 10) / 10,
    alignmentScore: Math.round(avgAlignment * 10) / 10,
    totalScore: calculatedScore,
    criticalGatesPassed,
    status,
    feedback: {
      challengerFeedback: `The Challenger evaluated your technical depth at ${avgChallenger.toFixed(1)}/5.0. ${
        avgChallenger >= 4.0
          ? "Exceptional depth, concrete metrics, and robust failure-mode analysis."
          : "Consider providing more explicit production metrics and systems tradeoffs."
      }`,
      coachingFeedback: `The Coaching Evaluator scored pedagogical delivery at ${avgCoaching.toFixed(1)}/5.0. ${
        avgCoaching >= 4.0
          ? "Exemplary constructive framing, step-by-step guidance, and psychological safety."
          : "Focus on turning critique into concrete, executable 48-hour student tasks."
      }`,
      alignmentFeedback: `The Alignment Evaluator measured hiring bar calibration at ${avgAlignment.toFixed(1)}/5.0. ${
        avgAlignment >= 4.0
          ? "Accurate calibration with Tier-1 engineering interview standards."
          : "Align guidance more closely with enterprise talent bars."
      }`,
      overallSummary:
        status === "passed"
          ? `Outstanding qualification result (${calculatedScore}/100). All critical gates passed. You are auto-approved to deliver ${blueprint.serviceTitle}.`
          : status === "review_required"
          ? `Solid performance (${calculatedScore}/100). Your assessment has been routed to the Trust & Safety review desk for final sign-off within 24 hours.`
          : `Assessment score (${calculatedScore}/100) fell short of the 70-point threshold. Review the improvement notes and retry after review.`,
      strengths,
      improvements,
    },
  };
}
