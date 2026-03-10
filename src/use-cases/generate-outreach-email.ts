import { buildEmailBrief } from "../domain/company-context.js";
import { deriveDescriptionInsights } from "../domain/description-insights.js";
import {
  deriveRunConfidence,
  selectBestEmailCandidate,
  summarizeViolationsForRetry,
  type CandidateAssessment,
} from "../domain/email-selection.js";
import { planHelperUsage } from "../domain/helper-confidence.js";
import type { CliInput, HelperLookupResult, RunConfidence } from "../domain/types.js";
import { mergeUsageStats, type TokenUsageStats } from "../lib/token-usage.js";
import type {
  EmailCandidateGenerator,
} from "../services/openai-email-generator.js";
import type {
  SectorResearchGateway,
  SectorResearchResponse,
} from "../services/openai-sector-researcher.js";

export type GenerateOutreachEmailDependencies = {
  helperGateway: {
    analyzeCompany(companyName: string): Promise<HelperLookupResult>;
  };
  researchGateway: SectorResearchGateway;
  emailGenerator: EmailCandidateGenerator;
  maxGenerationAttempts: number;
};

export type OutreachRunMetadata = {
  helper:
    | {
        status: "available";
        attempts: number;
        elapsedMs: number;
        confidence: number;
        confidenceTier: "high" | "medium" | "low";
      }
    | {
        status: "unavailable";
        attempts: number;
        elapsedMs: number;
        error: string;
      };
  research: SectorResearchResponse;
  usage?: TokenUsageStats;
  attemptsUsed: number;
  finalConfidence: RunConfidence;
  candidates: Array<{
    attemptNumber: number;
    angle: string;
    isValid: boolean;
    rankingScore: number;
    violations: string[];
  }>;
};

export type CandidateDiagnostic = {
  attemptNumber: number;
  angle: string;
  isValid: boolean;
  rankingScore: number;
  violations: string[];
  email: string;
};

export type OutreachGenerationResult = {
  email: string;
  metadata: OutreachRunMetadata;
  candidateDiagnostics: CandidateDiagnostic[];
};

function toCandidateSummary(candidate: CandidateAssessment) {
  return {
    attemptNumber: candidate.attemptNumber,
    angle: candidate.angle,
    isValid: candidate.isValid,
    rankingScore: candidate.rankingScore,
    violations: candidate.violations.map((violation) => violation.message),
  };
}

function toCandidateDiagnostic(candidate: CandidateAssessment): CandidateDiagnostic {
  return {
    attemptNumber: candidate.attemptNumber,
    angle: candidate.angle,
    isValid: candidate.isValid,
    rankingScore: candidate.rankingScore,
    violations: candidate.violations.map((violation) => violation.message),
    email: candidate.email,
  };
}

export async function generateOutreachEmail(
  input: CliInput,
  dependencies: GenerateOutreachEmailDependencies,
): Promise<OutreachGenerationResult> {
  const descriptionInsights = deriveDescriptionInsights(input.companyDescription);
  const helperResult = await dependencies.helperGateway.analyzeCompany(
    input.companyName,
  );
  const helperPlan =
    helperResult.status === "available"
      ? planHelperUsage(helperResult.analysis)
      : undefined;
  const researchResult = await dependencies.researchGateway.research({
    companyName: input.companyName,
    companyDescription: input.companyDescription,
    descriptionInsights,
    helperTier: helperPlan?.tier ?? "unavailable",
    ...(helperResult.status === "available"
      ? { helperAnalysis: helperResult.analysis }
      : {}),
  });
  const brief = buildEmailBrief({
    input,
    descriptionInsights,
    ...(helperPlan !== undefined ? { helperPlan } : {}),
    ...(researchResult.status === "used"
      ? { researchNotes: researchResult.notes }
      : {}),
  });

  const candidateSummaries: OutreachRunMetadata["candidates"] = [];
  const candidateDiagnostics: CandidateDiagnostic[] = [];
  const usageParts: Array<TokenUsageStats | undefined> = [
    "usage" in researchResult ? researchResult.usage : undefined,
  ];
  let retryFeedback: string[] = [];
  let lastWinner: CandidateAssessment | undefined;

  for (
    let attemptNumber = 1;
    attemptNumber <= dependencies.maxGenerationAttempts;
    attemptNumber += 1
  ) {
    const generation = await dependencies.emailGenerator.generateCandidates({
      brief,
      attemptNumber,
      retryFeedback,
    });

    usageParts.push(generation.usage);

    const selection = selectBestEmailCandidate({
      candidates: generation.candidates,
      brief,
      attemptNumber,
    });

    candidateSummaries.push(...selection.rankings.map(toCandidateSummary));
    candidateDiagnostics.push(...selection.rankings.map(toCandidateDiagnostic));
    lastWinner = selection.winner;

    if (selection.winner.isValid) {
      const mergedUsage = mergeUsageStats(usageParts);
      const metadata: OutreachRunMetadata = {
        helper:
          helperResult.status === "available"
            ? {
                status: "available",
                attempts: helperResult.attempts,
                elapsedMs: helperResult.elapsedMs,
                confidence: helperResult.analysis.confidence,
                confidenceTier: helperPlan?.tier ?? "low",
              }
            : {
                status: "unavailable",
                attempts: helperResult.attempts,
                elapsedMs: helperResult.elapsedMs,
                error: helperResult.error,
              },
        research: researchResult,
        attemptsUsed: attemptNumber,
        finalConfidence: deriveRunConfidence({
          winner: selection.winner,
          attemptsUsed: attemptNumber,
          helperTier: brief.helperConfidenceTier,
          researchUsed: researchResult.status === "used",
        }),
        candidates: candidateSummaries,
        ...(mergedUsage !== undefined ? { usage: mergedUsage } : {}),
      };

      return {
        email: selection.winner.email,
        metadata,
        candidateDiagnostics,
      };
    }

    retryFeedback = summarizeViolationsForRetry(selection.rankings);
  }

  throw new Error(
    `Unable to produce a compliant email after ${dependencies.maxGenerationAttempts} attempts. Last issues: ${
      lastWinner?.violations.map((violation) => violation.message).join("; ") ??
      "unknown"
    }`,
  );
}
