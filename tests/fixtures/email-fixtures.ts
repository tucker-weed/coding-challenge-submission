import type { EmailBrief } from "../../src/domain/company-context.js";

export const directBrief: EmailBrief = {
  recipientName: "Jane Doe",
  recipientFirstName: "Jane",
  companyName: "Riverline Sportsbook",
  companyDescription:
    "A sportsbook operator with high withdrawal volume and periodic support spikes.",
  tone: "direct",
  helperConfidenceTier: "high",
  helperPromptGuidance: "Use helper insights directly.",
  groundedFacts: [],
  tentativeHints: [],
  supportThemes: [
    "withdrawal and payout status questions",
    "high-volume support spikes",
  ],
  contextKeywords: ["withdrawal", "payout", "spike", "operator"],
  valuePropositionPoints: [],
  callToAction: "Ask for a short call.",
};

export const heuristicCompliantDirectEmail = `Hi Jane,

I'm reaching out from Conduet. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, with clean handoffs to human agents when review is needed.

Given Riverline Sportsbook's customer-facing volume and US requirements, even small reductions in handle time and repeat tickets can improve cost control and customer experience.

Conduet focuses on fast containment for common questions, policy-aware replies, and escalation paths that preserve auditability for sensitive cases. Would you be open to a quick 15-minute call next week?

Best,
Conduet`;

export const warmBrief: EmailBrief = {
  recipientName: "Jane Doe",
  recipientFirstName: "Jane",
  companyName: "ApexPay Gaming",
  companyDescription:
    "A payments provider for iGaming operators that handles payout status and fraud review tickets.",
  tone: "warm",
  helperConfidenceTier: "high",
  helperPromptGuidance: "Use helper insights directly.",
  groundedFacts: [],
  tentativeHints: [],
  supportThemes: [
    "withdrawal and payout status questions",
    "fraud review workflows",
  ],
  contextKeywords: ["payments", "payout", "fraud", "operator"],
  valuePropositionPoints: [],
  callToAction: "Ask for a short call.",
};

export const heuristicCompliantWarmEmail = `Hi Jane,

Hope you're doing well. I'm reaching out from Conduet because we work with support teams in compliance-heavy environments where payouts, fraud reviews, and identity workflows drive time-sensitive tickets.

From the outside, ApexPay Gaming looks like a business where support demand comes from multiple sides. Operators need fast answers, and players ask about payout status, settlement timing, or wallet issues.

Conduet helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases. Would you be open to a short conversation next week?

Warm regards,
Conduet`;
