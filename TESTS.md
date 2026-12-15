# Automated Tests

Run all automated tests with:

```bash
npm test
```

## Test Inventory

### 1. `src/lib/__tests__/cost-engine.test.ts` (8 tests)
1. **Model Catalog Coverage**: Verifies at least 6 providers are configured with flagship and smallest tiers represented.
2. **Exact Baseline Monthly Cost**: Checks raw input/output token multiplication against published per-1M pricing (`gpt-6.3-astra`).
3. **Zero Double-Counting Invariant**: Verifies that `downgrade + caching + batch + routing + committedCapacity === baselineMonthlyCost - optimizedMonthlyCost` and that caching savings never exceed post-downgrade cost.
4. **Sequential Order (Caching on Recommended Model)**: Confirms prompt caching is calculated on the downgraded model's rates rather than the replaced expensive model.
5. **Minimum Prefix Threshold Check**: Confirms caching is skipped with an explanation when the repeated prefix is below a provider's 1,024-token threshold.
6. **Honest Low-Savings Mode (<$50/mo)**: Confirms already-efficient workloads return `low_savings` without inventing artificial savings.
7. **High-Savings Meterline Trigger (>=$1,000/mo)**: Confirms multi-line enterprise workloads aggregate totals cleanly and surface `high_savings`.
8. **Context Window & Top-3 Options**: Confirms long-context workloads filter out models whose context window is smaller than `avgInputTokens + avgOutputTokens`.

*(Additional tests for LLM Plain-English intake Zod schema validation and rate-limiting/daily cap enforcement will be added in the next milestone.)*
