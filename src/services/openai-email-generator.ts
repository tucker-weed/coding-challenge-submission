import type OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import type { EmailBrief } from "../domain/company-context.js";
import { sanitizeEmailText } from "../domain/email-constraints.js";
import { generatedCandidateSchema, type GeneratedCandidate } from "../domain/types.js";
import { summarizeUsage, type TokenUsageStats, type UsagePricing } from "../lib/token-usage.js";
import { buildEmailGenerationInput, STATIC_GENERATION_INSTRUCTIONS } from "../prompts/email-generation.js";
import { retryWithBackoff } from "../lib/retry.js";
import { isRetryableOpenAIError } from "./openai-client.js";
import {
  coerceResponsesParseBody,
  type PromptCacheRetention,
} from "./openai-request-body.js";

export type EmailGenerationRequest = {
  brief: EmailBrief;
  attemptNumber: number;
  retryFeedback: string[];
};

export type EmailGenerationResponse = {
  candidates: GeneratedCandidate[];
  responseId: string;
  requestId?: string | undefined;
  attempts: number;
  usage?: TokenUsageStats | undefined;
};

export interface EmailCandidateGenerator {
  generateCandidates(
    request: EmailGenerationRequest,
  ): Promise<EmailGenerationResponse>;
}

export class OpenAIEmailGenerator implements EmailCandidateGenerator {
  constructor(
    private readonly client: OpenAI,
    private readonly settings: {
      model: string;
      reasoningEffort: "none" | "minimal" | "low" | "medium" | "high" | "xhigh";
      maxOutputTokens: number;
      maxRetries: number;
      candidateCount: number;
      promptCacheKey?: string | undefined;
      promptCacheRetention?: PromptCacheRetention | undefined;
      pricing?: UsagePricing | undefined;
    },
  ) {}

  async generateCandidates(
    request: EmailGenerationRequest,
  ): Promise<EmailGenerationResponse> {
    const candidateBundleSchema = z.object({
      candidates: z.array(generatedCandidateSchema).length(this.settings.candidateCount),
    });

    const result = await retryWithBackoff({
      maxRetries: this.settings.maxRetries,
      baseDelayMs: 250,
      shouldRetry: isRetryableOpenAIError,
      operation: async () => {
        const body = {
          model: this.settings.model,
          instructions: STATIC_GENERATION_INSTRUCTIONS,
          input: buildEmailGenerationInput({
            brief: request.brief,
            candidateCount: this.settings.candidateCount,
            attemptNumber: request.attemptNumber,
            retryFeedback: request.retryFeedback,
          }),
          reasoning: { effort: this.settings.reasoningEffort },
          max_output_tokens: this.settings.maxOutputTokens,
          text: {
            format: zodTextFormat(candidateBundleSchema, "email_candidate_bundle"),
          },
          store: false,
          ...(this.settings.promptCacheKey !== undefined
            ? { prompt_cache_key: `${this.settings.promptCacheKey}:email` }
            : {}),
          ...(this.settings.promptCacheRetention !== undefined
            ? { prompt_cache_retention: this.settings.promptCacheRetention }
            : {}),
        };

        return this.client.responses.parse(coerceResponsesParseBody(body));
      },
    });

    if (result.value.output_parsed === null) {
      throw new Error("OpenAI returned no parsed email candidates.");
    }

    const requestId = result.value._request_id ?? undefined;
    const parsedOutput = candidateBundleSchema.parse(
      result.value.output_parsed as unknown,
    );
    const candidates = parsedOutput.candidates.map((candidate) => ({
      ...candidate,
      body: sanitizeEmailText(candidate.body),
    }));
    const usage = summarizeUsage(result.value.usage, this.settings.pricing);

    return requestId !== undefined
      ? {
          candidates,
          responseId: result.value.id,
          requestId,
          attempts: result.attempts,
          ...(usage !== undefined ? { usage } : {}),
        }
      : {
          candidates,
          responseId: result.value.id,
          attempts: result.attempts,
          ...(usage !== undefined ? { usage } : {}),
        };
  }
}
