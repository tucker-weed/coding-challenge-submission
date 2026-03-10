import { describe, expect, it } from "vitest";

import { readConfig } from "../src/config.js";

describe("readConfig", () => {
  it("uses a dedicated research timeout when provided", () => {
    const config = readConfig({
      OPENAI_API_KEY: "test-key",
      OPENAI_TIMEOUT_MS: "20000",
      RESEARCH_TIMEOUT_MS: "45000",
    });

    expect(config.openai.timeoutMs).toBe(20_000);
    expect(config.research.timeoutMs).toBe(45_000);
  });

  it("defaults research timeout independently from the email timeout", () => {
    const config = readConfig({
      OPENAI_API_KEY: "test-key",
      OPENAI_TIMEOUT_MS: "15000",
    });

    expect(config.openai.timeoutMs).toBe(15_000);
    expect(config.research.timeoutMs).toBe(45_000);
  });
});
