type Matcher = {
  pattern: RegExp;
  label: string;
  keywords: string[];
};

export type DescriptionInsights = {
  sectorHints: string[];
  companyTypeHints: string[];
  supportThemes: string[];
  keywords: string[];
  summaryFacts: string[];
};

const sectorMatchers: Matcher[] = [
  {
    pattern: /\b(iGaming|sportsbook|sports betting|casino|betting)\b/i,
    label: "iGaming and sports betting",
    keywords: ["igaming", "sportsbook", "betting", "casino"],
  },
  {
    pattern: /\b(payment|payout|ACH|card|wallet|crypto)\b/i,
    label: "payments and money movement",
    keywords: ["payments", "payout", "ach", "card", "wallet", "crypto"],
  },
  {
    pattern: /\b(affiliate|traffic|media buying)\b/i,
    label: "affiliate marketing",
    keywords: ["affiliate", "traffic"],
  },
  {
    pattern: /\b(risk|fraud|compliance|KYC|AML)\b/i,
    label: "risk and compliance operations",
    keywords: ["risk", "fraud", "compliance", "kyc", "aml"],
  },
];

const companyTypeMatchers: Matcher[] = [
  {
    pattern: /\boperator\b/i,
    label: "operator",
    keywords: ["operator"],
  },
  {
    pattern: /\b(provider|platform|supplier)\b/i,
    label: "B2B supplier",
    keywords: ["provider", "platform", "supplier"],
  },
  {
    pattern: /\baffiliate\b/i,
    label: "affiliate",
    keywords: ["affiliate"],
  },
];

const supportThemeMatchers: Matcher[] = [
  {
    pattern: /\b(kyc|aml|verification|identity)\b/i,
    label: "identity and verification workflows",
    keywords: ["kyc", "aml", "verification", "identity"],
  },
  {
    pattern: /\b(withdrawal|withdrawals|payout|cashout|settlement)\b/i,
    label: "withdrawal and payout status questions",
    keywords: ["withdrawal", "payout", "cashout", "settlement"],
  },
  {
    pattern: /\b(promo|promotion|bonus|eligibility)\b/i,
    label: "promotion eligibility disputes",
    keywords: ["promo", "bonus", "eligibility"],
  },
  {
    pattern: /\b(fraud|risk review|chargeback)\b/i,
    label: "fraud review workflows",
    keywords: ["fraud", "risk", "chargeback"],
  },
  {
    pattern: /\b(account access|login|password)\b/i,
    label: "account access issues",
    keywords: ["account access", "login", "password"],
  },
  {
    pattern: /\b(high volume|support spike|spikes|surge|ticket volume)\b/i,
    label: "high-volume support spikes",
    keywords: ["high volume", "spike", "surge", "ticket volume"],
  },
];

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function collectMatches(source: string, matchers: Matcher[]) {
  const labels: string[] = [];
  const keywords: string[] = [];

  for (const matcher of matchers) {
    if (matcher.pattern.test(source)) {
      labels.push(matcher.label);
      keywords.push(...matcher.keywords);
    }
  }

  return {
    labels: unique(labels),
    keywords: unique(keywords),
  };
}

export function deriveDescriptionInsights(description: string): DescriptionInsights {
  const normalized = description.trim();
  const sectors = collectMatches(normalized, sectorMatchers);
  const companyTypes = collectMatches(normalized, companyTypeMatchers);
  const supportThemes = collectMatches(normalized, supportThemeMatchers);

  const summaryFacts = [
    sectors.labels.length > 0
      ? `Description suggests ${sectors.labels.join(" / ")}.`
      : undefined,
    companyTypes.labels.length > 0
      ? `Description suggests ${companyTypes.labels.join(" / ")}.`
      : undefined,
    supportThemes.labels.length > 0
      ? `Description highlights ${supportThemes.labels.join(", ")}.`
      : undefined,
  ].filter((value): value is string => value !== undefined);

  return {
    sectorHints: sectors.labels,
    companyTypeHints: companyTypes.labels,
    supportThemes: supportThemes.labels,
    keywords: unique([
      ...sectors.keywords,
      ...companyTypes.keywords,
      ...supportThemes.keywords,
    ]),
    summaryFacts,
  };
}
