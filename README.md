# Conduet Coding Challenge Submission

Standalone Node.js CLI that generates cold outreach emails for Conduet under strict style constraints.

## What It Does

- Prompts for recipient name, company name, company description, and tone.
- Calls the helper endpoint for structured go-to-market hints.
- Treats low-confidence helper responses differently from high-confidence ones.
- Optionally runs a separate web-search-backed research step via OpenAI when `ENABLE_SECTOR_RESEARCH=true`.
- Generates multiple email candidates, validates them with deterministic heuristics, and prints one final email.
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
