import { z } from "zod";

import type { PromptCacheRetention } from "./services/openai-request-body.js";

const reasoningEffortSchema = z.enum([
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
]);

const booleanish = z.preprocess((value) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) {
      return true;
    }
    if (["false", "0", "no", "off", ""].includes(normalized)) {
      return false;
    }
  }

  return value;
}, z.boolean());

const envSchema = z.object({
  OPENAI_API_KEY: z.string().trim().min(1).optional(),
  OPENAI_MODEL: z.string().trim().min(1).default("gpt-5"),
  OPENAI_REASONING_EFFORT: reasoningEffortSchema.default("low"),
  OPENAI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(200).default(900),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(20_000),
  OPENAI_MAX_RETRIES: z.coerce.number().int().min(0).default(2),
  EMAIL_CANDIDATE_COUNT: z.coerce.number().int().min(2).max(6).default(3),
  EMAIL_GENERATION_ATTEMPTS: z.coerce.number().int().min(1).max(4).default(2),
  ENABLE_SECTOR_RESEARCH: booleanish.default(false),
  RESEARCH_MODEL: z.string().trim().min(1).optional(),
  RESEARCH_REASONING_EFFORT: reasoningEffortSchema.default("low"),
  RESEARCH_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(100).default(450),
  RESEARCH_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(45_000),
  RESEARCH_SEARCH_CONTEXT_SIZE: z.enum(["low", "medium", "high"]).default("medium"),
  OPENAI_PROMPT_CACHE_KEY: z.string().trim().min(1).optional(),
  OPENAI_PROMPT_CACHE_RETENTION: z.enum(["in_memory", "24h"]).optional(),
  HELPER_ENDPOINT_URL: z
    .string()
    .url()
    .default(
      "https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis",
    ),
  HELPER_TIMEOUT_MS: z.coerce.number().int().min(250).default(4_000),
  HELPER_MAX_RETRIES: z.coerce.number().int().min(0).default(3),
  HELPER_RETRY_BASE_DELAY_MS: z.coerce.number().int().min(50).default(250),
  SHOW_RUN_METADATA: booleanish.default(false),
  SHOW_CANDIDATE_EMAILS: booleanish.default(false),
  SHOW_RESEARCH_OUTPUT: booleanish.default(false),
  INPUT_COST_PER_1M: z.coerce.number().positive().optional(),
  CACHED_INPUT_COST_PER_1M: z.coerce.number().positive().optional(),
  OUTPUT_COST_PER_1M: z.coerce.number().positive().optional(),
});

export type AppConfig = ReturnType<typeof readConfig>;

export function readConfig(source: NodeJS.ProcessEnv = process.env) {
  const env = envSchema.parse(source);
  const promptCacheRetention: PromptCacheRetention | undefined =
    env.OPENAI_PROMPT_CACHE_RETENTION;
  const pricing =
    env.INPUT_COST_PER_1M !== undefined ||
    env.CACHED_INPUT_COST_PER_1M !== undefined ||
    env.OUTPUT_COST_PER_1M !== undefined
      ? {
          inputPer1M: env.INPUT_COST_PER_1M,
          cachedInputPer1M: env.CACHED_INPUT_COST_PER_1M,
          outputPer1M: env.OUTPUT_COST_PER_1M,
        }
      : undefined;

  return {
    openai: {
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL,
      reasoningEffort: env.OPENAI_REASONING_EFFORT,
      maxOutputTokens: env.OPENAI_MAX_OUTPUT_TOKENS,
      timeoutMs: env.OPENAI_TIMEOUT_MS,
      maxRetries: env.OPENAI_MAX_RETRIES,
      candidateCount: env.EMAIL_CANDIDATE_COUNT,
      maxGenerationAttempts: env.EMAIL_GENERATION_ATTEMPTS,
      promptCacheKey: env.OPENAI_PROMPT_CACHE_KEY,
      promptCacheRetention,
      ...(pricing !== undefined ? { pricing } : {}),
    },
    research: {
      enabled: env.ENABLE_SECTOR_RESEARCH,
      model: env.RESEARCH_MODEL ?? env.OPENAI_MODEL,
      reasoningEffort: env.RESEARCH_REASONING_EFFORT,
      maxOutputTokens: env.RESEARCH_MAX_OUTPUT_TOKENS,
      timeoutMs: env.RESEARCH_TIMEOUT_MS,
      searchContextSize: env.RESEARCH_SEARCH_CONTEXT_SIZE,
      promptCacheKey: env.OPENAI_PROMPT_CACHE_KEY,
      promptCacheRetention,
    },
    helper: {
      endpointUrl: env.HELPER_ENDPOINT_URL,
      timeoutMs: env.HELPER_TIMEOUT_MS,
      maxRetries: env.HELPER_MAX_RETRIES,
      baseDelayMs: env.HELPER_RETRY_BASE_DELAY_MS,
    },
    output: {
      showMetadata: env.SHOW_RUN_METADATA,
      showCandidateEmails: env.SHOW_CANDIDATE_EMAILS,
      showResearchOutput: env.SHOW_RESEARCH_OUTPUT,
    },
  };
}
