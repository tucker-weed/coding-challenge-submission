import type { DescriptionInsights } from "../domain/description-insights.js";
import type { CompanyAnalysis, HelperConfidenceTier } from "../domain/types.js";

export const STATIC_RESEARCH_INSTRUCTIONS = `
Use the web search tool before answering.

You are researching sector-specific customer support conditions for Conduet's outbound sales workflow.
Return only concise, operationally useful notes.
Prefer claims that help explain ticket patterns, compliance pressure, payout friction, identity checks, or escalation complexity.
If evidence is weak or mixed, keep the language cautious.
`.trim();

export function buildSectorResearchInput(input: {
  companyName: string;
  companyDescription: string;
  descriptionInsights: DescriptionInsights;
  helperAnalysis?: CompanyAnalysis | undefined;
  helperTier: HelperConfidenceTier | "unavailable";
}): string {
  return JSON.stringify(
    {
      companyName: input.companyName,
      companyDescription: input.companyDescription,
      descriptionInsights: input.descriptionInsights,
      helperTier: input.helperTier,
      helperAnalysis: input.helperAnalysis ?? null,
    },
    null,
    2,
  );
}
