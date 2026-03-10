import "dotenv/config";

import { promptForCliInput } from "./cli/prompt-user.js";
import { readConfig } from "./config.js";
import { HelperApiClient } from "./services/helper-api-client.js";
import { OpenAIEmailGenerator } from "./services/openai-email-generator.js";
import { createOpenAIClient } from "./services/openai-client.js";
import {
  NoopSectorResearchGateway,
  OpenAISectorResearcher,
} from "./services/openai-sector-researcher.js";
import { generateOutreachEmail } from "./use-cases/generate-outreach-email.js";
import type { SectorResearchResponse } from "./services/openai-sector-researcher.js";

function formatCandidateDiagnostics(result: Awaited<ReturnType<typeof generateOutreachEmail>>): string {
  return result.candidateDiagnostics
    .map((candidate, index) => {
      const violations =
        candidate.violations.length > 0
          ? candidate.violations.join("; ")
          : "none";

      return [
        `Candidate ${index + 1}`,
        `attempt: ${candidate.attemptNumber}`,
        `angle: ${candidate.angle}`,
        `valid: ${candidate.isValid}`,
        `rankingScore: ${candidate.rankingScore}`,
        `violations: ${violations}`,
        "",
        candidate.email,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}

function formatResearchOutput(research: SectorResearchResponse): string {
  return `Research output\n${JSON.stringify(research, null, 2)}`;
}

async function main() {
  const config = readConfig();
  const cliInput = await promptForCliInput();
  const helperGateway = new HelperApiClient(config.helper);
  const emailClient = createOpenAIClient({
    apiKey: config.openai.apiKey,
    timeoutMs: config.openai.timeoutMs,
  });
  const emailGenerator = new OpenAIEmailGenerator(emailClient, config.openai);
  const researchGateway = config.research.enabled
    ? new OpenAISectorResearcher(
        createOpenAIClient({
          apiKey: config.openai.apiKey,
          timeoutMs: config.research.timeoutMs,
        }),
        {
        ...config.research,
        maxRetries: config.openai.maxRetries,
        },
      )
    : new NoopSectorResearchGateway();

  const result = await generateOutreachEmail(cliInput, {
    helperGateway,
    researchGateway,
    emailGenerator,
    maxGenerationAttempts: config.openai.maxGenerationAttempts,
  });

  process.stdout.write(`${result.email}\n`);

  if (config.output.showMetadata) {
    process.stderr.write(`${JSON.stringify(result.metadata, null, 2)}\n`);
  }

  if (config.output.showCandidateEmails) {
    process.stderr.write(`${formatCandidateDiagnostics(result)}\n`);
  }

  if (config.output.showResearchOutput) {
    process.stderr.write(`${formatResearchOutput(result.metadata.research)}\n`);
  }
}

void main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Unknown CLI error"}\n`,
  );
  process.exitCode = 1;
});
