import { companyAnalysisSchema, type HelperLookupResult } from "../domain/types.js";
import { retryWithBackoff } from "../lib/retry.js";

class RetryableHttpError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "RetryableHttpError";
    this.statusCode = statusCode;
  }
}

function isRetryableHelperError(error: unknown): boolean {
  if (error instanceof RetryableHttpError) {
    return true;
  }

  if (error instanceof DOMException && error.name === "AbortError") {
    return true;
  }

  return error instanceof TypeError;
}

export class HelperApiClient {
  constructor(
    private readonly config: {
      endpointUrl: string;
      timeoutMs: number;
      maxRetries: number;
      baseDelayMs: number;
    },
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async analyzeCompany(companyName: string): Promise<HelperLookupResult> {
    const startedAt = Date.now();
    let attempts = 0;

    try {
      const result = await retryWithBackoff({
        maxRetries: this.config.maxRetries,
        baseDelayMs: this.config.baseDelayMs,
        shouldRetry: isRetryableHelperError,
        operation: async (attemptNumber) => {
          attempts = attemptNumber;

          const response = await this.fetchImpl(this.config.endpointUrl, {
            method: "POST",
            headers: {
              "content-type": "application/json",
            },
            body: JSON.stringify({ name: companyName }),
            signal: AbortSignal.timeout(this.config.timeoutMs),
          });

          if ([429, 502, 503, 504].includes(response.status)) {
            throw new RetryableHttpError(
              response.status,
              `Helper endpoint returned ${response.status}`,
            );
          }

          if (!response.ok) {
            throw new Error(`Helper endpoint returned ${response.status}`);
          }

          return companyAnalysisSchema.parse(await response.json());
        },
      });

      return {
        status: "available",
        analysis: result.value,
        attempts: result.attempts,
        elapsedMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        status: "unavailable",
        attempts: Math.max(attempts, 1),
        elapsedMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : "Unknown helper error",
      };
    }
  }
}
