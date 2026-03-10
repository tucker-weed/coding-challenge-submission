import { describe, expect, it, vi } from "vitest";

import { HelperApiClient } from "../../src/services/helper-api-client.js";

describe("HelperApiClient", () => {
  it("retries 503s and eventually returns parsed analysis", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            vertical: "igaming",
            companyType: "operator",
            operatingRegions: ["US"],
            supportMotion: "high_volume",
            isCryptoRelated: false,
            kycAmlIntensity: "high",
            confidence: 0.82,
          }),
          { status: 200 },
        ),
      );

    const client = new HelperApiClient(
      {
        endpointUrl: "https://example.com/company-analysis",
        timeoutMs: 1_000,
        maxRetries: 2,
        baseDelayMs: 1,
      },
      fetchMock as unknown as typeof fetch,
    );

    const result = await client.analyzeCompany("Riverline Sportsbook");

    expect(result.status).toBe("available");
    expect(result.attempts).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns unavailable after exhausting retries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("busy", { status: 503 }));

    const client = new HelperApiClient(
      {
        endpointUrl: "https://example.com/company-analysis",
        timeoutMs: 1_000,
        maxRetries: 2,
        baseDelayMs: 1,
      },
      fetchMock as unknown as typeof fetch,
    );

    const result = await client.analyzeCompany("Riverline Sportsbook");

    expect(result.status).toBe("unavailable");
    expect(result.attempts).toBe(3);
  });
});
