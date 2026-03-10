import type { EmailBrief } from "./company-context.js";
import { validateEmailCandidate, type EmailValidationResult, type EmailViolation } from "./email-constraints.js";
import type { GeneratedCandidate, HelperConfidenceTier, RunConfidence } from "./types.js";

export type CandidateAssessment = {
  attemptNumber: number;
  angle: string;
  email: string;
  isValid: boolean;
  rankingScore: number;
  totalWords: number;
  contextMatches: string[];
  violations: EmailViolation[];
};

export type CandidateSelection = {
  winner: CandidateAssessment;
  rankings: CandidateAssessment[];
};

function scoreValidation(
  validation: EmailValidationResult,
  helperTier: HelperConfidenceTier | "unavailable",
): number {
  const hardViolations = validation.violations.filter(
    (item) => item.severity === "hard",
  ).length;
  const structuralViolations = validation.violations.filter(
    (item) => item.severity === "structural",
  ).length;
  const businessViolations = validation.violations.filter(
    (item) => item.severity === "business",
  ).length;

  let score =
    100 -
    hardViolations * 45 -
    structuralViolations * 18 -
    businessViolations * 22;

  score += validation.contextMatches.length * 4;

  if (validation.totalWords >= 105 && validation.totalWords <= 180) {
    score += 6;
  }

  if (validation.bodyParagraphs.length >= 3) {
    score += 8;
  }

  if (validation.longestSentenceWords <= 24) {
    score += 4;
  }

  if (helperTier === "high" && validation.contextMatches.length > 0) {
    score += 3;
  }

  return Math.max(0, Math.min(100, score));
}

function compareAssessments(a: CandidateAssessment, b: CandidateAssessment): number {
  if (a.isValid !== b.isValid) {
    return a.isValid ? -1 : 1;
  }

  if (a.rankingScore !== b.rankingScore) {
    return b.rankingScore - a.rankingScore;
  }

  if (a.contextMatches.length !== b.contextMatches.length) {
    return b.contextMatches.length - a.contextMatches.length;
  }

  return Math.abs(a.totalWords - 130) - Math.abs(b.totalWords - 130);
}

export function selectBestEmailCandidate(input: {
  candidates: GeneratedCandidate[];
  brief: EmailBrief;
  attemptNumber: number;
}): CandidateSelection {
  const rankings = input.candidates
    .map((candidate) => {
      const validation = validateEmailCandidate(candidate.body, input.brief);
      return {
        attemptNumber: input.attemptNumber,
        angle: candidate.angle,
        email: validation.sanitizedEmail,
        isValid: validation.violations.length === 0,
        rankingScore: scoreValidation(validation, input.brief.helperConfidenceTier),
        totalWords: validation.totalWords,
        contextMatches: validation.contextMatches,
        violations: validation.violations,
      } satisfies CandidateAssessment;
    })
    .sort(compareAssessments);

  const winner = rankings[0];

  if (!winner) {
    throw new Error("No candidates were available to score.");
  }

  return {
    winner,
    rankings,
  };
}

export function summarizeViolationsForRetry(rankings: CandidateAssessment[]): string[] {
  const messages = rankings.flatMap((ranking) =>
    ranking.violations.map((violation) => violation.message),
  );

  return [...new Set(messages)].slice(0, 5);
}

export function deriveRunConfidence(input: {
  winner: CandidateAssessment;
  attemptsUsed: number;
  helperTier: HelperConfidenceTier | "unavailable";
  researchUsed: boolean;
}): RunConfidence {
  if (!input.winner.isValid) {
    return "low";
  }

  if (
    input.winner.rankingScore >= 95 &&
    input.attemptsUsed === 1 &&
    (input.helperTier === "high" || input.researchUsed)
  ) {
    return "high";
  }

  if (input.winner.rankingScore >= 82) {
    return "medium";
  }

  return "low";
}
