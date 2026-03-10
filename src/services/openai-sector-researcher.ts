import type OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";

import type { DescriptionInsights } from "../domain/description-insights.js";
import type { CompanyAnalysis, HelperConfidenceTier, ResearchNotes } from "../domain/types.js";
import { researchNotesSchema } from "../domain/types.js";
import { retryWithBackoff } from "../lib/retry.js";
import { summarizeUsage, type TokenUsageStats } from "../lib/token-usage.js";
import { buildSectorResearchInput, STATIC_RESEARCH_INSTRUCTIONS } from "../prompts/sector-research.js";
import { isRetryableOpenAIError } from "./openai-client.js";
import {
  coerceResponsesParseBody,
  type PromptCacheRetention,
} from "./openai-request-body.js";

export type SectorResearchRequest = {
  companyName: string;
  companyDescription: string;
  descriptionInsights: DescriptionInsights;
  helperAnalysis?: CompanyAnalysis | undefined;
  helperTier: HelperConfidenceTier | "unavailable";
};

export type SectorResearchResponse =
  | {
      status: "used";
      notes: ResearchNotes;
      attempts: number;
      usedWebSearch: boolean;
      usage?: TokenUsageStats | undefined;
      responseId: string;
      requestId?: string | undefined;
    }
  | {
      status: "skipped";
      reason: string;
    }
  | {
      status: "failed";
      error: string;
      attempts: number;
      usedWebSearch: boolean;
      usage?: TokenUsageStats | undefined;
      responseId?: string | undefined;
      requestId?: string | undefined;
    };

export interface SectorResearchGateway {
  research(request: SectorResearchRequest): Promise<SectorResearchResponse>;
}

export class NoopSectorResearchGateway implements SectorResearchGateway {
  async research(): Promise<SectorResearchResponse> {
    return {
      status: "skipped",
      reason: "Sector research disabled.",
    };
  }
}

function wasWebSearchUsed(output: unknown): boolean {
  if (!Array.isArray(output)) {
    return false;
  }

  return output.some((item) => {
    const current = item as { type?: string };
    return current.type === "web_search_call";
  });
}

export class OpenAISectorResearcher implements SectorResearchGateway {
  constructor(
    private readonly client: OpenAI,
    private readonly settings: {
      model: string;
      reasoningEffort: "none" | "minimal" | "low" | "medium" | "high" | "xhigh";
      maxOutputTokens: number;
      maxRetries: number;
      searchContextSize: "low" | "medium" | "high";
      promptCacheKey?: string | undefined;
      promptCacheRetention?: PromptCacheRetention | undefined;
    },
  ) {}

  async research(request: SectorResearchRequest): Promise<SectorResearchResponse> {
    try {
      const result = await retryWithBackoff({
        maxRetries: this.settings.maxRetries,
        baseDelayMs: 250,
        shouldRetry: isRetryableOpenAIError,
        operation: async () => {
          const body = {
            model: this.settings.model,
            instructions: STATIC_RESEARCH_INSTRUCTIONS,
            input: buildSectorResearchInput(request),
            reasoning: { effort: this.settings.reasoningEffort },
            max_output_tokens: this.settings.maxOutputTokens,
            tools: [
              {
                type: "web_search" as const,
                search_context_size: this.settings.searchContextSize,
              },
            ],
            text: {
              format: zodTextFormat(researchNotesSchema, "sector_research"),
            },
            store: false,
            ...(this.settings.promptCacheKey !== undefined
              ? { prompt_cache_key: `${this.settings.promptCacheKey}:research` }
              : {}),
            ...(this.settings.promptCacheRetention !== undefined
              ? { prompt_cache_retention: this.settings.promptCacheRetention }
              : {}),
          };

          return this.client.responses.parse(coerceResponsesParseBody(body));
        },
      });

      const requestId = result.value._request_id ?? undefined;
      const usedWebSearch = wasWebSearchUsed(result.value.output);
      const usage = summarizeUsage(result.value.usage);
      const parsedOutput =
        result.value.output_parsed !== null
          ? researchNotesSchema.parse(result.value.output_parsed as unknown)
          : null;

      if (!usedWebSearch || parsedOutput === null) {
        return requestId !== undefined
          ? {
              status: "failed",
              error: "Research response did not complete with a web search-backed result.",
              attempts: result.attempts,
              usedWebSearch,
              responseId: result.value.id,
              requestId,
              ...(usage !== undefined ? { usage } : {}),
            }
          : {
              status: "failed",
              error: "Research response did not complete with a web search-backed result.",
              attempts: result.attempts,
              usedWebSearch,
              responseId: result.value.id,
              ...(usage !== undefined ? { usage } : {}),
            };
      }

      return requestId !== undefined
        ? {
            status: "used",
            notes: parsedOutput,
            attempts: result.attempts,
            usedWebSearch,
            responseId: result.value.id,
            requestId,
            ...(usage !== undefined ? { usage } : {}),
          }
        : {
            status: "used",
            notes: parsedOutput,
            attempts: result.attempts,
            usedWebSearch,
            responseId: result.value.id,
            ...(usage !== undefined ? { usage } : {}),
          };
    } catch (error) {
      return {
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown research error",
        attempts: 1,
        usedWebSearch: false,
      };
    }
  }
}
