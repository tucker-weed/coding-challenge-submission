import { describe, expect, it } from "vitest";

import type { EmailGenerationRequest } from "../../src/services/openai-email-generator.js";
import type { SectorResearchRequest } from "../../src/services/openai-sector-researcher.js";
import { generateOutreachEmail } from "../../src/use-cases/generate-outreach-email.js";

describe("generateOutreachEmail", () => {
  it("retries generation when the first set of candidates fails heuristics", async () => {
    const generationCalls: EmailGenerationRequest[] = [];
    const researchCalls: SectorResearchRequest[] = [];

    const result = await generateOutreachEmail(
      {
        recipientName: "Jane Doe",
        companyName: "Riverline Sportsbook",
        companyDescription:
          "A sportsbook operator with high withdrawal volume and frequent KYC tickets.",
        tone: "direct",
      },
      {
        helperGateway: {
          analyzeCompany: async () => ({
            status: "available" as const,
            analysis: {
              vertical: "igaming",
              companyType: "operator",
              operatingRegions: ["US"],
              supportMotion: "high_volume",
              isCryptoRelated: false,
              kycAmlIntensity: "high",
              confidence: 0.15,
            },
            attempts: 1,
            elapsedMs: 10,
          }),
        },
        researchGateway: {
          research: async (request) => {
            researchCalls.push(request);
            return {
              status: "skipped" as const,
              reason: "Disabled in test.",
            };
          },
        },
        emailGenerator: {
          async generateCandidates(request) {
            generationCalls.push(request);

            if (request.attemptNumber === 1) {
              return {
                attempts: 1,
                responseId: "resp_first",
                candidates: [
                  {
                    angle: "generic",
                    body: `Hi Jane,

Additionally, Riverline Sportsbook is fantastic.

Best,
Conduet`,
                  },
                ],
              };
            }

            return {
              attempts: 1,
              responseId: "resp_second",
              candidates: [
                {
                  angle: "operator pain points",
                  body: `Hi Jane,

I'm reaching out from Conduet. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access while keeping clean handoffs to human agents when a case needs review.

Riverline Sportsbook appears to deal with withdrawal volume, KYC questions, and repeatable game-day spikes that can create a lot of avoidable support traffic. Conduet helps reduce resolution time, deflect repetitive tickets, and keep agents focused on higher-risk cases.

Would you be open to a quick 15-minute call next week to see if this could help?

Best,
Conduet`,
                },
              ],
            };
          },
        },
        maxGenerationAttempts: 2,
      },
    );

    expect(result.metadata.attemptsUsed).toBe(2);
    expect(result.metadata.finalConfidence).toBe("medium");
    expect(result.email).toContain("Riverline Sportsbook");
    expect(generationCalls[0]?.brief.helperConfidenceTier).toBe("low");
    expect(generationCalls[1]?.retryFeedback.length).toBeGreaterThan(0);
    expect(researchCalls).toHaveLength(1);
  });
});
