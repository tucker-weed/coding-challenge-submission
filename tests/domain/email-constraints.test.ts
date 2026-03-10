import { describe, expect, it } from "vitest";

import { validateEmailCandidate } from "../../src/domain/email-constraints.js";
import {
  directBrief,
  heuristicCompliantDirectEmail,
  heuristicCompliantWarmEmail,
  warmBrief,
} from "../fixtures/email-fixtures.js";

describe("validateEmailCandidate", () => {
  it("accepts a heuristic-compliant direct email that matches the target style", () => {
    const result = validateEmailCandidate(heuristicCompliantDirectEmail, directBrief);

    expect(result.violations).toEqual([]);
  });

  it("accepts a heuristic-compliant warm email that matches the target style", () => {
    const result = validateEmailCandidate(heuristicCompliantWarmEmail, warmBrief);

    expect(result.violations).toEqual([]);
  });

  it("flags hard bans and structural issues heuristically", () => {
    const result = validateEmailCandidate(
      `Hi Jane,

Furthermore, Riverline Sportsbook is fantastic — it looks busy! Additionally, your team likely sees payout questions every day! Additionally, we can help.

Best,
Conduet`,
      directBrief,
    );

    expect(result.violations.map((item) => item.code)).toContain("hard.fantastic");
    expect(result.violations.map((item) => item.code)).toContain("hard.em_dash");
    expect(result.violations.map((item) => item.code)).toContain("hard.ai_transition");
    expect(result.violations.map((item) => item.code)).toContain(
      "structure.exclamation_limit",
    );
  });

  it("requires a direct email to use the direct signoff", () => {
    const result = validateEmailCandidate(
      heuristicCompliantDirectEmail.replace("Best,", "Warm regards,"),
      directBrief,
    );

    expect(result.violations.map((item) => item.code)).toContain(
      "business.signoff_direct",
    );
  });

  it("requires a warm email to use the warm signoff", () => {
    const result = validateEmailCandidate(
      heuristicCompliantWarmEmail.replace("Warm regards,", "Best,"),
      warmBrief,
    );

    expect(result.violations.map((item) => item.code)).toContain(
      "business.signoff_warm",
    );
  });

  it("requires a warm email to open with a brief courteous line", () => {
    const result = validateEmailCandidate(
      heuristicCompliantWarmEmail.replace(
        "Hope you're doing well. ",
        "",
      ),
      warmBrief,
    );

    expect(result.violations.map((item) => item.code)).toContain(
      "business.tone_warm",
    );
  });

  it("rejects the weak compressed draft shape from the example", () => {
    const result = validateEmailCandidate(
      `Jane, Riverline Sportsbook likely sees a lot of avoidable support traffic around promo eligibility, withdrawals, and account verification. That mix is a strong operational fit for automation because the questions repeat, the rules are clear, and volume spikes are predictable. Conduet automates those repetitive workflows so queues stay manageable, response times drop, and agents can spend time on higher-risk cases. Could we set up a short 15-minute call next week?

Conduet`,
      directBrief,
    );

    expect(result.violations.map((item) => item.code)).toContain(
      "structure.greeting",
    );
    expect(result.violations.map((item) => item.code)).toContain(
      "structure.signature",
    );
    expect(result.violations.map((item) => item.code)).toContain(
      "structure.body_paragraphs",
    );
    expect(result.violations.map((item) => item.code)).toContain(
      "business.tone_direct",
    );
  });
});
