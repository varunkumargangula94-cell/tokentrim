# Automated Tests

Run all automated tests with:

```bash
npm test
```

## Test Inventory (17 Automated Tests)

### 1. `src/lib/__tests__/cost-engine.test.ts` (9 tests)
1. **Model Catalog Coverage**: Verifies at least 6 providers are configured with flagship and smallest tiers represented.
2. **Exact Baseline Monthly Cost**: Checks raw input/output token multiplication against published per-1M pricing (`gpt-6.3-astra`).
3. **Zero Double-Counting Invariant**: Verifies that `downgrade + caching + batch + routing + committedCapacity === baselineMonthlyCost - optimizedMonthlyCost` and that caching savings never exceed post-downgrade cost.
4. **Sequential Order (Caching on Recommended Model)**: Confirms prompt caching is calculated on the downgraded model's rates rather than the replaced expensive model.
5. **Minimum Prefix Threshold Check**: Confirms caching is skipped with an explanation when the repeated prefix is below a provider's 1,024-token threshold.
6. **Honest Low-Savings Mode (<$50/mo)**: Confirms already-efficient workloads return `low_savings` without inventing artificial savings.
7. **High-Savings Meterline Trigger (>=$1,000/mo)**: Confirms multi-line enterprise workloads aggregate totals cleanly and surface `high_savings`.
8. **Context Window & Top-3 Options**: Confirms long-context workloads filter out models whose context window is smaller than `avgInputTokens + avgOutputTokens`.
9. **Recommended Model Is #1 Post-Cache/Batch**: Verifies that caching-capable models rank above non-caching models when prefix sharing is high so the recommended model is always the cheapest Top-3 option.

### 2. `src/lib/__tests__/intake-schema.test.ts` (4 tests)
9. **Structured LLM Output Normalization**: Validates markdown-fenced JSON, numeric coercion, alias mapping (`gpt-4o` -> `gpt-6.2-sol`), and `inferredFields` parsing.
10. **Malformed & Out-of-Bounds Rejection**: Confirms invalid JSON, unknown model IDs, and negative token/request counts fail strict Zod validation so the API falls back safely to the manual form.
11. **Input Length Guardrail**: Verifies intake descriptions shorter than 10 chars or longer than 2,000 chars are rejected cleanly.
12. **Per-IP Rate Limiting & $5/Day Hard Cap**: Confirms the sliding-window IP limiter blocks requests above quota and the daily spend tracker halts LLM calls before exceeding `$5.00/day` (and resets on a new UTC date).

### 3. `src/lib/__tests__/report-privacy.test.ts` (1 test)
13. **Public Report PII Stripping**: Verifies `toPublicReport` strips `email`, `companyName`, `role`, and `monthlySpendBand` while preserving workloads and savings calculations.

### 4. `src/lib/__tests__/csv-import.test.ts` (3 tests — Bonus CSV Import)
14. **Multi-Model OpenAI/Anthropic CSV Parsing**: Verifies per-request input/output averages and cache-read prefix ratios from usage CSV exports.
15. **Row Aggregation & Alias Mapping**: Verifies multiple rows for the same model combine cleanly and unknown model IDs emit a non-fatal warning.
16. **Invalid CSV Rejection**: Verifies malformed or header-only CSV input throws a clear error message.
