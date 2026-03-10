function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function retryWithBackoff<T>(input: {
  operation: (attemptNumber: number) => Promise<T>;
  maxRetries: number;
  baseDelayMs: number;
  shouldRetry: (error: unknown) => boolean;
}): Promise<{ value: T; attempts: number }> {
  let attemptNumber = 0;

  while (true) {
    attemptNumber += 1;

    try {
      return {
        value: await input.operation(attemptNumber),
        attempts: attemptNumber,
      };
    } catch (error) {
      const shouldRetry =
        attemptNumber <= input.maxRetries && input.shouldRetry(error);

      if (!shouldRetry) {
        throw error;
      }

      const jitter = Math.floor(Math.random() * input.baseDelayMs);
      const delayMs = input.baseDelayMs * 2 ** (attemptNumber - 1) + jitter;
      await sleep(delayMs);
    }
  }
}
