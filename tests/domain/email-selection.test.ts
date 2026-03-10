import { describe, expect, it } from "vitest";

import {
  deriveRunConfidence,
  selectBestEmailCandidate,
  summarizeViolationsForRetry,
} from "../../src/domain/email-selection.js";
import {
  heuristicCompliantWarmEmail,
  warmBrief as brief,
} from "../fixtures/email-fixtures.js";

describe("selectBestEmailCandidate", () => {
  it("prefers the valid candidate over invalid ones", () => {
    const selection = selectBestEmailCandidate({
      brief,
      attemptNumber: 1,
      candidates: [
        {
          angle: "generic",
          body: `Hi Jane,

Additionally, ApexPay Gaming is fantastic.

Best,
Conduet`,
        },
        {
          angle: "payments pain points",
          body: heuristicCompliantWarmEmail,
        },
      ],
    });

    expect(selection.winner.angle).toBe("payments pain points");
    expect(selection.winner.isValid).toBe(true);
  });

  it("produces useful retry guidance and confidence", () => {
    const selection = selectBestEmailCandidate({
      brief,
      attemptNumber: 1,
      candidates: [
        {
          angle: "too generic",
          body: `Hi Jane,

Additionally, we help support teams.

Best,
Conduet`,
        },
      ],
    });

    const retryGuidance = summarizeViolationsForRetry(selection.rankings);

    expect(retryGuidance.length).toBeGreaterThan(0);
    expect(
      deriveRunConfidence({
        winner: selection.winner,
        attemptsUsed: 1,
        helperTier: "high",
        researchUsed: false,
      }),
    ).toBe("low");
  });
});
