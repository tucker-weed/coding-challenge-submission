import type { EmailBrief } from "../domain/company-context.js";

export const STATIC_GENERATION_INSTRUCTIONS = `
You write cold outbound emails for Conduet.

Goal:
- write concise, specific outreach that feels like it came from a commercially aware operator
- make the company sound understood, not guessed at
- keep the tone human and low-hype
- produce an email that reads like a real person wrote it, not a compressed sales blurb

Hard bans:
- never use an em dash
- never use the word fantastic
- never start a sentence with Furthermore or Additionally

Structural rules:
- no more than one exclamation mark in the whole email
- no two consecutive sentences may start with the same word
- no sentence may exceed 30 words
- use this shape:
  1. greeting line like "Hi Jane,"
  2. short intro paragraph
  3. short relevance and value paragraph
  4. short CTA paragraph
  5. tone-specific sign-off line, then "Conduet" on its own line
- use 3 short body paragraphs before the sign-off
- target about 85 to 180 words
- do not collapse the whole email into one dense paragraph

Content requirements:
- include the recipient's name
- include the full company name at least once
- explain why the company's support environment is a strong fit for automation
- explain Conduet's value in operational terms
- ask for a short call
- sign off as Conduet

Style rules:
- no bullet lists
- no generic AI-sounding filler
- no mention of AI-generated writing
- no verbatim reuse of stock examples
- keep it fresh and natural
- when a thought wants to run long, break it into two clean sentences instead of compressing it
- direct tone means professional, crisp, and commercially grounded
- direct tone should open clearly, for example by saying you are reaching out from Conduet
- direct tone is not abrupt, slangy, or overly casual
- direct tone must sign off with "Best,"
- warm tone can be slightly more relational, but still concise and commercially serious
- warm tone should begin the first body paragraph with one brief professional courtesy sentence for a business recipient, such as "Hope you're doing well." or "I hope your week is going well."
- warm tone must sign off with "Warm regards,"
- for direct tone, the strongest pattern is:
  1. "I'm reaching out from Conduet. We help..."
  2. a paragraph about operational impact, repeat tickets, handle time, cost, customer experience, or auditability
  3. "Would you be open..." as the CTA
- prefer natural business language such as "Given [company]'s..." over compressed copy like "This is a strong fit"

Return JSON with:
{
  "candidates": [
    { "angle": "short label", "body": "full email body" }
  ]
}
`.trim();

export function buildEmailGenerationInput(input: {
  brief: EmailBrief;
  candidateCount: number;
  attemptNumber: number;
  retryFeedback: string[];
}): string {
  return JSON.stringify(
    {
      attemptNumber: input.attemptNumber,
      candidateCount: input.candidateCount,
      recipientName: input.brief.recipientName,
      recipientFirstName: input.brief.recipientFirstName,
      companyName: input.brief.companyName,
      companyDescription: input.brief.companyDescription,
      tone: input.brief.tone,
      toneGuidance:
        input.brief.tone === "direct"
          ? [
              "Use a professional, straightforward opener.",
              "Do not sound casual or breezy.",
              "Avoid soft greetings like `Hope you're doing well.`",
              "Mention the full company name in the relevance paragraph.",
              "Make paragraph two explain operational impact, not just product features.",
              "A strong CTA starts with `Would you be open`.",
              "Use `Best,` as the sign-off line.",
            ]
          : [
              "Use a slightly warmer opener.",
              "Start the first body paragraph with one short courtesy sentence such as `Hope you're doing well.` or `I hope your week is going well.`",
              "Keep that courtesy sentence brief and professional for a cold business email.",
              "Keep the tone polished, not gushy.",
              "Mention the full company name in the relevance paragraph.",
              "Prefer two shorter sentences over one packed sentence.",
              "Use `Warm regards,` as the sign-off line.",
            ],
      paragraphPlan: [
        "Greeting line addressed to the recipient by first name.",
        input.brief.tone === "direct"
          ? "Paragraph 1: explicit Conduet intro and the kinds of workflows Conduet automates."
          : "Paragraph 1: one short courtesy sentence, then the Conduet intro and the kinds of workflows Conduet automates.",
        "Paragraph 2: why this company's support environment is operationally suited to automation.",
        "Paragraph 3: a short request for a 15-minute call next week.",
        input.brief.tone === "direct"
          ? "Sign off with `Best,`, then put `Conduet` on its own line."
          : "Sign off with `Warm regards,`, then put `Conduet` on its own line.",
      ],
      helperConfidenceTier: input.brief.helperConfidenceTier,
      helperPromptGuidance: input.brief.helperPromptGuidance,
      groundedFacts: input.brief.groundedFacts,
      tentativeHints: input.brief.tentativeHints,
      supportThemes: input.brief.supportThemes,
      valuePropositionPoints: input.brief.valuePropositionPoints,
      callToAction: input.brief.callToAction,
      researchSummary: input.brief.researchSummary ?? null,
      retryFeedback:
        input.retryFeedback.length > 0 ? input.retryFeedback : undefined,
    },
    null,
    2,
  );
}
