import type { DescriptionInsights } from "./description-insights.js";
import type { HelperSignalPlan } from "./helper-confidence.js";
import type {
  CliInput,
  HelperConfidenceTier,
  ResearchNotes,
  Tone,
} from "./types.js";

export type EmailBrief = {
  recipientName: string;
  recipientFirstName: string;
  companyName: string;
  companyDescription: string;
  tone: Tone;
  helperConfidenceTier: HelperConfidenceTier | "unavailable";
  helperPromptGuidance: string;
  groundedFacts: string[];
  tentativeHints: string[];
  supportThemes: string[];
  contextKeywords: string[];
  valuePropositionPoints: string[];
  callToAction: string;
  researchSummary?: string;
};

type BuildEmailBriefInput = {
  input: CliInput;
  descriptionInsights: DescriptionInsights;
  helperPlan?: HelperSignalPlan | undefined;
  researchNotes?: ResearchNotes | undefined;
};

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function extractKeywordsFromFreeText(values: string[]): string[] {
  return unique(
    values
      .flatMap((value) => value.toLowerCase().split(/[^a-z0-9]+/i))
      .map((value) => value.trim())
      .filter((value) => value.length > 2),
  );
}

export function buildEmailBrief({
  input,
  descriptionInsights,
  helperPlan,
  researchNotes,
}: BuildEmailBriefInput): EmailBrief {
  const recipientFirstName =
    input.recipientName.trim().split(/\s+/)[0] ?? input.recipientName.trim();
  const supportThemes = unique([
    ...descriptionInsights.supportThemes,
    ...(helperPlan?.supportThemes ?? []),
    ...(researchNotes?.supportPainPoints ?? []),
  ]);
  const groundedFacts = unique([
    `Company description: ${input.companyDescription}`,
    ...descriptionInsights.summaryFacts,
    ...(helperPlan?.groundedFacts ?? []),
    ...(researchNotes ? [`Web research summary: ${researchNotes.sectorSummary}`] : []),
  ]);
  const tentativeHints = unique(helperPlan?.tentativeHints ?? []);
  const contextKeywords = unique([
    ...descriptionInsights.keywords,
    ...(helperPlan?.keywords ?? []),
    ...extractKeywordsFromFreeText(supportThemes),
    ...extractKeywordsFromFreeText(researchNotes?.supportPainPoints ?? []),
  ]);

  return {
    recipientName: input.recipientName,
    recipientFirstName,
    companyName: input.companyName,
    companyDescription: input.companyDescription,
    tone: input.tone,
    helperConfidenceTier: helperPlan?.tier ?? "unavailable",
    helperPromptGuidance:
      helperPlan?.promptGuidance ??
      "No helper data was available. Personalize the email from the company description only.",
    groundedFacts,
    tentativeHints,
    supportThemes,
    contextKeywords,
    valuePropositionPoints: [
      "automate repetitive support workflows",
      "reduce resolution time",
      "deflect repetitive tickets",
      "help agents focus on sensitive or complex cases",
    ],
    callToAction: "Ask for a short 15-minute call next week.",
    ...(researchNotes !== undefined
      ? { researchSummary: researchNotes.outreachAngle }
      : {}),
  };
}
