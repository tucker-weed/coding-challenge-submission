import type {
  CompanyAnalysis,
  HelperConfidenceTier,
} from "./types.js";

export type HelperSignalPlan = {
  tier: HelperConfidenceTier;
  groundedFacts: string[];
  tentativeHints: string[];
  supportThemes: string[];
  keywords: string[];
  promptGuidance: string;
};

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function asKeywords(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }

  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((item) => item.trim())
    .filter((item) => item.length > 2);
}

function deriveSupportThemes(analysis: CompanyAnalysis): string[] {
  const themes: string[] = [];

  if (analysis.supportMotion === "high_volume") {
    themes.push("high-volume support queues");
  }

  if (analysis.kycAmlIntensity === "high") {
    themes.push("KYC and AML review workflows");
  }

  if (analysis.companyType?.toLowerCase().includes("operator")) {
    themes.push("player-facing support demand");
  }

  if (analysis.isCryptoRelated) {
    themes.push("wallet and crypto-related support questions");
  }

  return unique(themes);
}

// Threshold choice is deliberate:
// high confidence can drive direct personalization, medium confidence is useful but should
// be phrased cautiously, and low confidence should not be treated as factual.
export function classifyHelperConfidence(confidence: number): HelperConfidenceTier {
  if (confidence >= 0.75) {
    return "high";
  }

  if (confidence >= 0.4) {
    return "medium";
  }

  return "low";
}

export function planHelperUsage(analysis: CompanyAnalysis): HelperSignalPlan {
  const tier = classifyHelperConfidence(analysis.confidence);
  const supportThemes = deriveSupportThemes(analysis);
  const groundedFacts: string[] = [];
  const tentativeHints: string[] = [];
  const keywords = unique([
    ...asKeywords(analysis.vertical),
    ...asKeywords(analysis.companyType),
    ...asKeywords(analysis.supportMotion),
    ...asKeywords(analysis.kycAmlIntensity),
    ...supportThemes.flatMap((item) => asKeywords(item)),
    ...(analysis.isCryptoRelated ? ["crypto", "wallet"] : []),
  ]);

  if (tier === "high") {
    if (analysis.vertical) {
      groundedFacts.push(`Helper identifies the vertical as ${analysis.vertical}.`);
    }
    if (analysis.companyType) {
      groundedFacts.push(`Helper identifies the company type as ${analysis.companyType}.`);
    }
    if (analysis.supportMotion) {
      groundedFacts.push(`Helper suggests a ${analysis.supportMotion} support motion.`);
    }
    if (analysis.operatingRegions.length > 0) {
      groundedFacts.push(
        `Helper suggests operating regions: ${analysis.operatingRegions.join(", ")}.`,
      );
    }
    if (analysis.kycAmlIntensity) {
      groundedFacts.push(
        `Helper suggests ${analysis.kycAmlIntensity} KYC or AML intensity.`,
      );
    }
    if (analysis.isCryptoRelated) {
      groundedFacts.push("Helper suggests the business is crypto-related.");
    }

    return {
      tier,
      groundedFacts,
      tentativeHints,
      supportThemes,
      keywords,
      promptGuidance:
        "Helper signals are high confidence. You can personalize operational details directly, but still keep the wording natural and concise.",
    };
  }

  if (analysis.vertical) {
    tentativeHints.push(`Likely vertical: ${analysis.vertical}.`);
  }
  if (analysis.companyType) {
    tentativeHints.push(`Likely company type: ${analysis.companyType}.`);
  }
  if (analysis.supportMotion) {
    tentativeHints.push(`Likely support motion: ${analysis.supportMotion}.`);
  }
  if (analysis.isCryptoRelated) {
    tentativeHints.push("Potentially crypto-related.");
  }

  return {
    tier,
    groundedFacts,
    tentativeHints,
    supportThemes,
    keywords,
    promptGuidance:
      tier === "medium"
        ? "Helper signals are medium confidence. Use them as directional clues and avoid overstating uncertain specifics."
        : "Helper signals are low confidence. Treat them as weak hints only and rely primarily on the user-provided description.",
  };
}
