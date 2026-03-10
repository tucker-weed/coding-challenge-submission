import type OpenAI from "openai";

export type PromptCacheRetention = "in_memory" | "24h";

// The application keeps the documented `in_memory` spelling throughout its own
// config surface. The installed SDK types still expect `in-memory`, so this
// helper isolates that typing mismatch at the boundary.
export function coerceResponsesParseBody(
  body: unknown,
): Parameters<OpenAI["responses"]["parse"]>[0] {
  return body as Parameters<OpenAI["responses"]["parse"]>[0];
}
