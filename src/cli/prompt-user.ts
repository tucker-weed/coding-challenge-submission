import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";

import { cliInputSchema, toneSchema, type CliInput } from "../domain/types.js";

export interface PromptClient {
  ask(question: string): Promise<string>;
  close(): void;
}

export function createReadlinePromptClient(): PromptClient {
  const terminal = createInterface({ input, output });

  return {
    ask(question: string) {
      return terminal.question(question);
    },
    close() {
      terminal.close();
    },
  };
}

async function promptUntilValid(
  promptClient: PromptClient,
  question: string,
  validate: (value: string) => boolean,
  errorMessage: string,
): Promise<string> {
  while (true) {
    const answer = (await promptClient.ask(question)).trim();
    if (validate(answer)) {
      return answer;
    }

    output.write(`${errorMessage}\n`);
  }
}

export async function promptForCliInput(
  promptClient: PromptClient = createReadlinePromptClient(),
): Promise<CliInput> {
  try {
    const recipientName = await promptUntilValid(
      promptClient,
      "Recipient's name: ",
      (value) =>
        cliInputSchema.shape.recipientName.safeParse(value).success,
      "Recipient name is required.",
    );
    const companyName = await promptUntilValid(
      promptClient,
      "Company name: ",
      (value) => cliInputSchema.shape.companyName.safeParse(value).success,
      "Company name is required.",
    );
    const companyDescription = await promptUntilValid(
      promptClient,
      "Short company description: ",
      (value) =>
        cliInputSchema.shape.companyDescription.safeParse(value).success,
      "Description must be at least 20 characters.",
    );
    const tone = await promptUntilValid(
      promptClient,
      "Tone (direct/warm): ",
      (value) => toneSchema.safeParse(value).success,
      "Tone must be `direct` or `warm`.",
    );

    return cliInputSchema.parse({
      recipientName,
      companyName,
      companyDescription,
      tone,
    });
  } finally {
    promptClient.close();
  }
}
