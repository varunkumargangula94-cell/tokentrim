# Plain-English Intake Prompts & Schema

TokenTrim uses an LLM (`gemini-3.5-flash-lite`) **in one place only**: converting an engineer's plain-English workload description into structured workload lines that are reviewed and edited by the user before any deterministic cost calculation runs.

## System Prompt (`src/lib/intake-schema.ts` -> `buildIntakeSystemPrompt`)

```text
You are a structured LLM workload parser for TokenTrim.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into strict JSON matching the schema below. Do NOT compute prices or recommend models.

Available currentModelId values (choose ONLY from this exact list; map legacy references like "GPT-4-class" to "gpt-6.2-sol" or "gpt-6.3-astra", "Claude Sonnet" to "claude-sonnet-5-5", "Gemini Flash" to "gemini-3.8-flash"):
<Enumerated 19 models from MODEL_CATALOG>

Task types (exact strings):
- "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multistep"

Quality requirements (exact strings):
- "must_stay_frontier" | "good_enough" | "cheapest_that_works"

Estimation rules when values are omitted:
- Support chat/assistant: avgInputTokens ~ 1800 (if "long system prompt" mentioned -> 2800 and repeatedPrefixShare ~ 0.65), avgOutputTokens ~ 350.
- Classification / ticket tagging: avgInputTokens ~ 600, avgOutputTokens ~ 40, repeatedPrefixShare ~ 0.35.
- Nightly / async / batch jobs: batchEligibleShare ~ 1.0; real-time chat: batchEligibleShare ~ 0.0.
- ALWAYS list every field name whose value you estimated or defaulted (not explicitly stated by the user) inside "inferredFields".

Return valid JSON ONLY (no markdown fences, no commentary) with shape:
{
  "workloads": [{ label, currentModelId, requestsPerMonth, avgInputTokens, avgOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, batchEligibleShare, inferredFields }],
  "summaryNote": string
}
```

## Output Schema (`IntakeResponseSchema`)
- Validated strictly with Zod in `src/lib/intake-schema.ts`:
  - `workloads`: 1–8 entries, bounded positive counts (`requestsPerMonth` 1..1B, `avgInputTokens` 10..1M, `avgOutputTokens` 5..200k), `repeatedPrefixShare` in `[0, 0.95]`, `batchEligibleShare` in `[0, 1]`.
  - `currentModelId`: strict enum of the 19 catalog IDs (after deterministic alias normalization).
  - `inferredFields`: string array surfaced in the UI with `"AI-inferred"` badges so users know exactly which assumptions to verify.

## What We Tried That Didn't Work
1. **Unconstrained free-form model strings**: Early prompt drafts asked for "the provider and model name," which caused the LLM to emit `"GPT-4-class"` or `"OpenAI GPT-4o"` that failed catalog lookup. Switching to an enumerated ID menu inside the system prompt + deterministic `MODEL_ALIAS_MAP` normalization before Zod validation eliminated lookup mismatches.
2. **Asking the LLM to output estimated monthly dollar spend**: Letting the LLM estimate cost produced hallucinated token math and ignored caching thresholds. We explicitly forbade cost math in the system prompt ("Do NOT compute prices or recommend models") and routed everything through our deterministic engine.
3. **Single-pass missing `inferredFields`**: Without explicit examples in the prompt, the model often returned `inferredFields: []` even when token lengths were guessed. Adding explicit heuristic defaults and instructing it to flag every unstated field fixed transparency in the review step.
