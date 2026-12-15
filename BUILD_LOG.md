# Build Log

## Day 1 — 2026-12-15
**Hours worked:** 3.5
**Shipped today:** Initialized the `tokentrim` Next.js + TypeScript + Tailwind + Vitest repository, configured GitHub Actions CI (`lint`, `typecheck`, `test`), verified live December 2026 official pricing and benchmark sources across 6 providers (19 models) in `PRICING_SOURCES.md` and `MODEL_TIERS.md`, and built + tested the sequential deterministic cost engine (`src/lib/models.ts`, `src/lib/cost-engine.ts`, 8 passing Vitest unit tests).
**Learned:** Separating optimization levers into a strict sequential waterfall (downgrade -> caching -> batch -> routing -> Meterline 20% committed capacity) is essential; computing caching or batch discounts against the replaced baseline model would overstate savings by 5x–10x. Also learned that DeepSeek models expose automatic caching + 50% off-peak windows rather than a separate batch endpoint, while serverless open-weight Llama endpoints lack cross-request cache discounts.
**Stuck on:** Setting up a clean local Postgres & Resend sandbox workflow without requiring users to configure credentials just to test the cost engine; resolved by keeping the engine pure and decoupling DB/email behind environment-aware adapters.
**Tomorrow:** Build the Plain-English AI intake endpoint (`/api/intake`) with strict Zod schema validation, $5/day spend cap + IP rate limiter, LLM schema validation tests, and the interactive workload builder + results dashboard UI.
