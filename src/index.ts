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

async function main() {
  const config = readConfig();
  const cliInput = await promptForCliInput();
  const helperGateway = new HelperApiClient(config.helper);
  const openAiClient = createOpenAIClient({
    apiKey: config.openai.apiKey,
    timeoutMs: config.openai.timeoutMs,
  });
  const emailGenerator = new OpenAIEmailGenerator(openAiClient, config.openai);
  const researchGateway = config.research.enabled
    ? new OpenAISectorResearcher(openAiClient, {
        ...config.research,
        maxRetries: config.openai.maxRetries,
      })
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
}

void main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Unknown CLI error"}\n`,
  );
  process.exitCode = 1;
});
