## Submission

Hi @agould65 — here is my coding challenge submission, please let me know if you have any questions, and when we should schedule going over it. I look forward to your feedback!

---

# Conduet Coding Challenge Submission

Standalone Node.js CLI that generates cold outreach emails for Conduet under strict style constraints.

## What It Does

- Prompts for recipient name, company name, company description, and tone.
- Calls the helper endpoint for structured go-to-market hints.
- Treats low-confidence helper responses differently from high-confidence ones.
- Optionally runs a separate web-search-backed research step via OpenAI when `ENABLE_SECTOR_RESEARCH=true`.
- Generates `EMAIL_CANDIDATE_COUNT` email candidates in one OpenAI call per attempt, validates them with deterministic heuristics, and prints one final email.
- Tracks usage metadata and optional cost estimates without changing the default CLI output contract.

## Design Choices

### Confidence handling

The helper response includes a confidence score, so the app does not treat every helper field as equally trustworthy.

- `high` confidence: `>= 0.75`
- `medium` confidence: `>= 0.40` and `< 0.75`
- `low` confidence: `< 0.40`

Reasoning:

- High confidence is strong enough to personalize operational details directly.
- Medium confidence is useful, but should be phrased more cautiously.
- Low confidence is treated as a hint source, not a fact source.

This logic lives in [src/domain/helper-confidence.ts](./src/domain/helper-confidence.ts).

### Prompting strategy

I did not use the challenge examples as verbatim few-shot examples. That would raise the risk of style overfitting and accidental mimicry. Instead, the prompt uses:

- stable system-style instructions
- structured factual context
- explicit hard bans and structural rules
- retry feedback from the heuristic validator when a generation attempt fails

### Prompt caching

Prompt caching is automatic on recent OpenAI models, but this project also keeps cacheable content stable:

- repeated instructions are kept in constant prompt prefixes
- dynamic company-specific context is appended separately
- `prompt_cache_key` and `prompt_cache_retention` can be set through env vars

For a single CLI run, the practical benefit is small. For repeated use or batch runs, it is a reasonable optimization.

### Research search context

`RESEARCH_SEARCH_CONTEXT_SIZE` controls how much web-search context the optional research step can pull into the model call.

- `low`: cheapest and fastest, but narrower context
- `medium`: balanced default
- `high`: broader context, with more latency and token use

This only applies when `ENABLE_SECTOR_RESEARCH=true`.

`RESEARCH_TIMEOUT_MS` controls how long the app will wait for that research call. It is separate from `OPENAI_TIMEOUT_MS` because web-search-backed research can take longer than email generation.

### Generation attempts vs retries

Two config values look similar, but they solve different problems.

- `EMAIL_GENERATION_ATTEMPTS`:
  How many fresh generation rounds the app is allowed to run if the returned candidates fail heuristic validation.
  Each round is a new prompt execution with new retry feedback.
  One round produces all `EMAIL_CANDIDATE_COUNT` candidates in a single LLM call.

- `OPENAI_MAX_RETRIES`:
  How many transport-level retries happen for one OpenAI call if there is a transient failure like a timeout or `503`.
  It retries the same request, not a new creative generation.
  In [src/lib/retry.ts](./src/lib/retry.ts), `maxRetries=2` means up to 3 total tries.

Example:

- `EMAIL_CANDIDATE_COUNT=3`
- `EMAIL_GENERATION_ATTEMPTS=2`
- `OPENAI_MAX_RETRIES=2`

This means one generation round returns 3 candidates in one model call. If that batch fails heuristics, the app may run one more fresh generation round. Each model call may itself be retried up to 2 extra times if the OpenAI request fails transiently.

Retry behavior during generation is intentionally winner-based:

- The app retries only when the best candidate in a batch is still invalid after scoring and validation.
- It does not retry just because one candidate in the batch is invalid.
- Each attempt generates all candidates in one call, ranks them, and returns immediately if at least one winning candidate is valid in [src/use-cases/generate-outreach-email.ts](./src/use-cases/generate-outreach-email.ts).

## Run

```bash
npm install
npm run dev
```

Create a local `.env` file if you want to run it against live services.

For the built CLI:

```bash
npm start
```

`npm start` rebuilds the project first, so it works on a clean checkout without a pre-existing `dist/` directory.

## Verify

```bash
npm run verify
```

## Optional Metadata

Set `SHOW_RUN_METADATA=true` to print run diagnostics and token usage to `stderr` while keeping the final email on `stdout`.

Set `SHOW_CANDIDATE_EMAILS=true` to print every generated candidate email, plus its `rankingScore` and validator issues, to `stderr`. This is useful for onboarding and prompt debugging without changing the normal CLI output contract.

Set `SHOW_RESEARCH_OUTPUT=true` to print the research step result to `stderr`. When research succeeds, this shows the parsed `sectorSummary`, `supportPainPoints`, and `outreachAngle` that can influence the final email.

`SHOW_CANDIDATE_EMAILS`, `SHOW_RESEARCH_OUTPUT`, and `SHOW_RUN_METADATA` are independent. Turn on only the views you need.

### Viewing stderr output

If you run the CLI normally in a terminal, `stderr` is already visible.

```bash
npm start
```

Useful patterns:

```bash
# Save only the final email from stdout.
npm start > final-email.txt

# Save diagnostics from stderr.
npm start 2> debug.log

# See everything together and keep a copy.
npm start 2>&1 | tee run.log
```
