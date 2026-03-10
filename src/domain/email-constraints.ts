import {
  countWords,
  getSentenceStartWord,
  normalizeForComparison,
  normalizeWhitespacePreservingParagraphs,
  splitIntoParagraphs,
  splitIntoSentences,
} from "../lib/sentences.js";
import type { EmailBrief } from "./company-context.js";
import type { Tone } from "./types.js";

export type ViolationSeverity = "hard" | "structural" | "business";

export type EmailViolation = {
  code: string;
  message: string;
  severity: ViolationSeverity;
};

export type EmailValidationResult = {
  sanitizedEmail: string;
  violations: EmailViolation[];
  sentences: string[];
  paragraphs: string[];
  bodyParagraphs: string[];
  totalWords: number;
  longestSentenceWords: number;
  exclamationCount: number;
  contextMatches: string[];
};

const closingLinePattern = /^(best|regards|warm regards|thanks|thank you),?$/i;

function getSignatureLines(email: string): {
  closingLine: string | undefined;
  senderLine: string | undefined;
} {
  const lines = normalizeWhitespacePreservingParagraphs(email)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return {
    closingLine: lines.at(-2),
    senderLine: lines.at(-1),
  };
}

function includesRecipient(email: string, brief: EmailBrief): boolean {
  const normalized = normalizeForComparison(email);
  return (
    normalized.includes(normalizeForComparison(brief.recipientName)) ||
    normalized.includes(normalizeForComparison(brief.recipientFirstName))
  );
}

function includesCompany(email: string, companyName: string): boolean {
  return normalizeForComparison(email).includes(normalizeForComparison(companyName));
}

function countKeywordMatches(email: string, keywords: string[]): string[] {
  const normalized = normalizeForComparison(email);

  return [...new Set(
    keywords.filter((keyword) =>
      normalized.includes(normalizeForComparison(keyword)),
    ),
  )];
}

function countValuePropMatches(email: string): number {
  const normalized = normalizeForComparison(email);
  const valueKeywords = [
    "conduet",
    "automate",
    "automation",
    "support",
    "workflow",
    "workflows",
    "resolution",
    "ticket",
    "tickets",
    "agent",
    "agents",
    "deflect",
  ];

  return new Set(
    valueKeywords.filter((keyword) => normalized.includes(keyword)),
  ).size;
}

function includesCallToAction(email: string): boolean {
  return /\b(call|conversation|chat|meet|meeting)\b/i.test(email);
}

function hasGreetingParagraph(email: string, brief: EmailBrief): boolean {
  const firstParagraph = splitIntoParagraphs(email)[0];

  if (!firstParagraph) {
    return false;
  }

  const normalized = normalizeForComparison(firstParagraph);

  return (
    normalized.startsWith(`hi ${normalizeForComparison(brief.recipientFirstName)}`) ||
    normalized.startsWith(`hello ${normalizeForComparison(brief.recipientFirstName)}`) ||
    normalized.startsWith(`hi ${normalizeForComparison(brief.recipientName)}`) ||
    normalized.startsWith(`hello ${normalizeForComparison(brief.recipientName)}`)
  );
}

function hasConduetSignature(email: string): boolean {
  const signature = getSignatureLines(email);

  if (signature.closingLine === undefined || signature.senderLine === undefined) {
    return false;
  }

  return (
    signature.senderLine === "Conduet" &&
    closingLinePattern.test(signature.closingLine)
  );
}

function hasExpectedToneSignoff(email: string, tone: Tone): boolean {
  const signature = getSignatureLines(email);

  if (signature.senderLine !== "Conduet") {
    return false;
  }

  if (tone === "direct") {
    return signature.closingLine === "Best,";
  }

  return signature.closingLine === "Warm regards,";
}

function getBodyParagraphs(email: string): string[] {
  const paragraphs = splitIntoParagraphs(email);

  if (paragraphs.length <= 1) {
    return [];
  }

  const withoutGreeting = paragraphs.slice(1);
  const lastParagraph = withoutGreeting.at(-1);

  if (lastParagraph !== undefined) {
    const signatureLines = lastParagraph
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (
      signatureLines.length === 2 &&
      closingLinePattern.test(signatureLines[0] ?? "") &&
      signatureLines[1] === "Conduet"
    ) {
      return withoutGreeting.slice(0, -1);
    }
  }

  if (withoutGreeting.length >= 2) {
    const secondLastParagraph = withoutGreeting.at(-2);

    if (
      lastParagraph === "Conduet" &&
      secondLastParagraph !== undefined &&
      closingLinePattern.test(secondLastParagraph)
    ) {
      return withoutGreeting.slice(0, -2);
    }
  }

  return withoutGreeting;
}

function hasExpectedDirectTone(email: string): boolean {
  const normalized = normalizeForComparison(email);

  return (
    /(i m reaching out from conduet|reaching out from conduet|we help support teams)/i.test(
      normalized,
    ) && !/hope you re doing well/i.test(normalized)
  );
}

function hasWarmRelationalOpener(bodyParagraphs: string[]): boolean {
  const openingParagraph = bodyParagraphs[0];

  if (openingParagraph === undefined) {
    return false;
  }

  return /^(hope you(?:'| a)?re doing well|i hope you(?:'| a)?re doing well|hope your week is going well|i hope your week is going well|hope you(?:'| a)?re well|i hope you(?:'| a)?re well)\b/i.test(
    openingParagraph,
  );
}

function hasExpectedWarmTone(email: string, bodyParagraphs: string[]): boolean {
  const normalized = normalizeForComparison(email);

  return (
    hasWarmRelationalOpener(bodyParagraphs) &&
    /(reaching out from conduet|we work with support teams)/i.test(normalized)
  );
}

export function sanitizeEmailText(email: string): string {
  return normalizeWhitespacePreservingParagraphs(email).replace(/!{2,}/g, "!");
}

export function validateEmailCandidate(
  email: string,
  brief: EmailBrief,
): EmailValidationResult {
  const normalizedInput = normalizeWhitespacePreservingParagraphs(email);
  const sanitizedEmail = sanitizeEmailText(email);
  const sentences = splitIntoSentences(sanitizedEmail);
  const paragraphs = splitIntoParagraphs(sanitizedEmail);
  const bodyParagraphs = getBodyParagraphs(sanitizedEmail);
  const violations: EmailViolation[] = [];
  const contextMatches = countKeywordMatches(sanitizedEmail, brief.contextKeywords);
  const exclamationCount = (sanitizedEmail.match(/!/g) ?? []).length;
  const totalWords = countWords(sanitizedEmail);

  if (normalizedInput.includes("—")) {
    violations.push({
      code: "hard.em_dash",
      message: "Em dashes are not allowed.",
      severity: "hard",
    });
  }

  if (/\bfantastic\b/i.test(sanitizedEmail)) {
    violations.push({
      code: "hard.fantastic",
      message: "The word `fantastic` is not allowed.",
      severity: "hard",
    });
  }

  if (exclamationCount > 1) {
    violations.push({
      code: "structure.exclamation_limit",
      message: "Use no more than one exclamation mark in the entire email.",
      severity: "structural",
    });
  }

  if (!hasGreetingParagraph(sanitizedEmail, brief)) {
    violations.push({
      code: "structure.greeting",
      message: "Open with a real greeting such as `Hi Jane,`.",
      severity: "structural",
    });
  }

  if (!hasConduetSignature(sanitizedEmail)) {
    violations.push({
      code: "structure.signature",
      message: "End with a natural sign-off and `Conduet` on its own line.",
      severity: "structural",
    });
  }

  if (bodyParagraphs.length < 3) {
    violations.push({
      code: "structure.body_paragraphs",
      message: "Use at least three short body paragraphs: intro, relevance/value, and CTA.",
      severity: "structural",
    });
  }

  if (totalWords < 85) {
    violations.push({
      code: "structure.too_short",
      message: "The email is too short to feel considered. Target roughly 85 to 180 words.",
      severity: "structural",
    });
  }

  let previousStartWord: string | undefined;
  let longestSentenceWords = 0;

  for (const sentence of sentences) {
    const wordCount = countWords(sentence);
    longestSentenceWords = Math.max(longestSentenceWords, wordCount);
    const startWord = getSentenceStartWord(sentence);

    if (startWord === "furthermore" || startWord === "additionally") {
      violations.push({
        code: "hard.ai_transition",
        message: "Do not start a sentence with `Furthermore` or `Additionally`.",
        severity: "hard",
      });
    }

    if (wordCount > 30) {
      violations.push({
        code: "structure.long_sentence",
        message: "Keep every sentence at 30 words or fewer.",
        severity: "structural",
      });
    }

    if (startWord !== undefined && previousStartWord === startWord) {
      violations.push({
        code: "structure.repeated_sentence_start",
        message: "Do not start consecutive sentences with the same word.",
        severity: "structural",
      });
    }

    previousStartWord = startWord;
  }

  if (!includesRecipient(sanitizedEmail, brief)) {
    violations.push({
      code: "business.recipient",
      message: "Include the recipient's name.",
      severity: "business",
    });
  }

  if (!includesCompany(sanitizedEmail, brief.companyName)) {
    violations.push({
      code: "business.company",
      message: "Include the company name.",
      severity: "business",
    });
  }

  if (countValuePropMatches(sanitizedEmail) < 4) {
    violations.push({
      code: "business.value_prop",
      message: "Make Conduet's support automation value proposition explicit.",
      severity: "business",
    });
  }

  if (!includesCallToAction(sanitizedEmail)) {
    violations.push({
      code: "business.cta",
      message: "Include a clear suggestion for a short call or meeting.",
      severity: "business",
    });
  }

  if (brief.contextKeywords.length > 0 && contextMatches.length === 0) {
    violations.push({
      code: "business.personalization",
      message:
        "Make the email feel specific to the company's support environment, not generic.",
      severity: "business",
    });
  }

  if (brief.tone === "direct" && !hasExpectedDirectTone(sanitizedEmail)) {
    violations.push({
      code: "business.tone_direct",
      message:
        "For `direct`, use a professional outreach style with a straightforward Conduet intro, not an abrupt or chatty opening.",
      severity: "business",
    });
  }

  if (brief.tone === "direct" && !hasExpectedToneSignoff(sanitizedEmail, "direct")) {
    violations.push({
      code: "business.signoff_direct",
      message: "For `direct`, sign off with `Best,` and then `Conduet`.",
      severity: "business",
    });
  }

  if (brief.tone === "warm" && !hasExpectedWarmTone(sanitizedEmail, bodyParagraphs)) {
    violations.push({
      code: "business.tone_warm",
      message:
        "For `warm`, open with one short professional courtesy line such as `Hope you're doing well.` before the Conduet intro.",
      severity: "business",
    });
  }

  if (brief.tone === "warm" && !hasExpectedToneSignoff(sanitizedEmail, "warm")) {
    violations.push({
      code: "business.signoff_warm",
      message: "For `warm`, sign off with `Warm regards,` and then `Conduet`.",
      severity: "business",
    });
  }

  return {
    sanitizedEmail,
    violations,
    sentences,
    paragraphs,
    bodyParagraphs,
    totalWords,
    longestSentenceWords,
    exclamationCount,
    contextMatches,
  };
}
