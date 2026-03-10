export type UsagePricing = {
  inputPer1M?: number | undefined;
  cachedInputPer1M?: number | undefined;
  outputPer1M?: number | undefined;
};

export type TokenUsageStats = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cachedInputTokens: number;
  reasoningTokens: number;
  estimatedCostUsd?: number;
};

type OpenAIUsageShape = {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  input_tokens_details?: {
    cached_tokens?: number;
  };
  output_tokens_details?: {
    reasoning_tokens?: number;
  };
};

function isUsageShape(value: unknown): value is OpenAIUsageShape {
  return typeof value === "object" && value !== null;
}

function roundUsd(value: number): number {
  return Number(value.toFixed(6));
}

export function summarizeUsage(
  usage: unknown,
  pricing?: UsagePricing,
): TokenUsageStats | undefined {
  if (!isUsageShape(usage)) {
    return undefined;
  }

  const inputTokens = usage.input_tokens ?? 0;
  const outputTokens = usage.output_tokens ?? 0;
  const totalTokens = usage.total_tokens ?? inputTokens + outputTokens;
  const cachedInputTokens = usage.input_tokens_details?.cached_tokens ?? 0;
  const reasoningTokens = usage.output_tokens_details?.reasoning_tokens ?? 0;

  const estimatedCostUsd =
    pricing?.inputPer1M !== undefined &&
    pricing.outputPer1M !== undefined &&
    pricing.cachedInputPer1M !== undefined
      ? roundUsd(
          ((inputTokens - cachedInputTokens) * pricing.inputPer1M +
            cachedInputTokens * pricing.cachedInputPer1M +
            outputTokens * pricing.outputPer1M) /
            1_000_000,
        )
      : undefined;

  return estimatedCostUsd !== undefined
    ? {
        inputTokens,
        outputTokens,
        totalTokens,
        cachedInputTokens,
        reasoningTokens,
        estimatedCostUsd,
      }
    : {
        inputTokens,
        outputTokens,
        totalTokens,
        cachedInputTokens,
        reasoningTokens,
      };
}

export function mergeUsageStats(
  values: Array<TokenUsageStats | undefined>,
): TokenUsageStats | undefined {
  const definedValues = values.filter(
    (value): value is TokenUsageStats => value !== undefined,
  );

  if (definedValues.length === 0) {
    return undefined;
  }

  const estimatedCostUsd = definedValues.some(
    (value) => value.estimatedCostUsd !== undefined,
  )
    ? roundUsd(
        definedValues.reduce(
          (sum, value) => sum + (value.estimatedCostUsd ?? 0),
          0,
        ),
      )
    : undefined;

  return estimatedCostUsd !== undefined
    ? {
        inputTokens: definedValues.reduce((sum, value) => sum + value.inputTokens, 0),
        outputTokens: definedValues.reduce(
          (sum, value) => sum + value.outputTokens,
          0,
        ),
        totalTokens: definedValues.reduce((sum, value) => sum + value.totalTokens, 0),
        cachedInputTokens: definedValues.reduce(
          (sum, value) => sum + value.cachedInputTokens,
          0,
        ),
        reasoningTokens: definedValues.reduce(
          (sum, value) => sum + value.reasoningTokens,
          0,
        ),
        estimatedCostUsd,
      }
    : {
        inputTokens: definedValues.reduce((sum, value) => sum + value.inputTokens, 0),
        outputTokens: definedValues.reduce(
          (sum, value) => sum + value.outputTokens,
          0,
        ),
        totalTokens: definedValues.reduce((sum, value) => sum + value.totalTokens, 0),
        cachedInputTokens: definedValues.reduce(
          (sum, value) => sum + value.cachedInputTokens,
          0,
        ),
        reasoningTokens: definedValues.reduce(
          (sum, value) => sum + value.reasoningTokens,
          0,
        ),
      };
}
