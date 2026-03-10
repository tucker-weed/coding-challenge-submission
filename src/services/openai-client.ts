import OpenAI from "openai";

export function createOpenAIClient(input: {
  apiKey: string | undefined;
  timeoutMs: number;
}): OpenAI {
  if (!input.apiKey) {
    throw new Error(
      "OPENAI_API_KEY is required to run the live CLI. Keep it unset when only running tests.",
    );
  }

  return new OpenAI({
    apiKey: input.apiKey,
    timeout: input.timeoutMs,
    maxRetries: 0,
  });
}

export function isRetryableOpenAIError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const maybeStatus = Number(
    (error as { status?: number | string }).status ?? Number.NaN,
  );

  if ([408, 409, 429, 500, 502, 503, 504].includes(maybeStatus)) {
    return true;
  }

  return ["APIConnectionError", "APIConnectionTimeoutError", "AbortError"].includes(
    error.name,
  );
}
