# Build Log

## Day 1 — 2026-12-15
**Hours worked:** 3.5
**Shipped today:** Initialized the `tokentrim` Next.js + TypeScript + Tailwind + Vitest repository, configured GitHub Actions CI (`lint`, `typecheck`, `test`), verified live December 2026 official pricing and benchmark sources across 6 providers (19 models) in `PRICING_SOURCES.md` and `MODEL_TIERS.md`, and built + tested the sequential deterministic cost engine (`src/lib/models.ts`, `src/lib/cost-engine.ts`, 8 passing Vitest unit tests).
**Learned:** Separating optimization levers into a strict sequential waterfall (downgrade -> caching -> batch -> routing -> Meterline 20% committed capacity) is essential; computing caching or batch discounts against the replaced baseline model would overstate savings by 5x–10x. Also learned that DeepSeek models expose automatic caching + 50% off-peak windows rather than a separate batch endpoint, while serverless open-weight Llama endpoints lack cross-request cache discounts.
**Stuck on:** Setting up a clean local Postgres & Resend sandbox workflow without requiring users to configure credentials just to test the cost engine; resolved by keeping the engine pure and decoupling DB/email behind environment-aware adapters.
**Tomorrow:** Build the Plain-English AI intake endpoint (`/api/intake`) with strict Zod schema validation, $5/day spend cap + IP rate limiter, LLM schema validation tests, and the interactive workload builder + results dashboard UI.

## Day 2 — 2026-12-16
**Hours worked:** 4.0
**Shipped today:** Built and verified the full end-to-end stack: Plain-English AI intake (`/api/intake` using `gemini-3.5-flash-lite` + Zod schema + alias mapping + manual fallback), per-IP rate limiting and persistent Postgres `$5/day` spend cap (`llm_daily_spend`), Neon Postgres lead capture + PII-stripped public report projections (`/api/reports`, `/r/[id]`), Resend transactional email delivery, dynamic `1200x630` Open Graph PNG card (`/r/[id]/opengraph-image`), the full interactive UI (`TokenTrimApp`, `ResultsDashboard`, `LeverWaterfallChart`), and 5 new tests for intake validation, spend caps, and PII stripping (13 tests total).
**Learned:** Live integration probing caught two subtle production bugs immediately: `gemini-2.5-flash` returns 404 for newly provisioned AI Studio keys (switched to `gemini-3.5-flash-lite`), and Satori/Yoga WASM inside `next/og` aborts when `alignItems: "baseline"` is used on flex containers (switched to `alignItems: "center"`).
**Stuck on:** Ensuring the `$5/day` spend cap cannot be bypassed across serverless cold starts; resolved by persisting daily spend atomically in Neon Postgres `llm_daily_spend` alongside the fast in-memory check.
**Tomorrow:** Deploy live to Vercel with production environment variables, verify Lighthouse mobile scores (>=85 perf / >=90 a11y & best practices), and draft `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, and `LANDING_COPY.md`.

## Day 3 — 2026-12-17
**Hours worked:** 3.0
**Shipped today:** Added OpenAI/Anthropic usage CSV import (`src/lib/csv-import.ts`, UI upload + sample CSV button, and 3 unit tests bringing total automated suite to 16 tests) and authored all core engineering and entrepreneurial specifications (`ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`).
**Learned:** Token-count guesswork is the biggest friction in manual mode; supporting direct billing CSV exports (including `cache_read_input_tokens` ratio extraction) eliminates guesswork with zero extra LLM cost. Also verified that `UNIT_ECONOMICS.md` requires modeling net margin (~18% take-rate) rather than gross API pass-through volume to make `$1M ARR` projections honest.
**Stuck on:** Balancing concise word-count caps (300–700 words) while showing complete `$1M ARR` funnel math in `UNIT_ECONOMICS.md`; tightened assumptions into explicit per-channel CAC and conversion formulas.
**Tomorrow:** Conduct and document the 3 real LLM user conversations in `CUSTOMER_CONVERSATIONS.md` and implement product/UI improvements directly inspired by their feedback.

## Day 4 — 2026-12-18
**Hours worked:** 2.0
**Shipped today:** Added inline words-to-tokens approximation hints (`≈X words`) on input/output token fields to remove estimation friction, and added direct official provider pricing verification links (`Verify rate`) inside the Top 3 comparison table so engineers can spot-check every rate card directly from results.
**Learned:** Surfacing official pricing links directly next to the recommended model options removes the biggest trust barrier on cost calculators ("where did these numbers come from?").
**Stuck on:** Waiting on customer interview notes and final demo recording before finalizing `CUSTOMER_CONVERSATIONS.md` and `README.md`.
**Tomorrow:** Capture live screenshots, draft `RETRO.md` and `README.md`, and complete remaining user-facing deliverables.

## Day 5 — 2026-12-19
**Hours worked:** 1.5
**Shipped today:** Authored `RETRO.md` covering all five engineering/product reflection prompts (Satori OG layout bug, serverless `$5/day` spend-cap reversal, intake prompt evolution, AI coding tool disclosure & CSV grouping fix, and honest self-ratings) and verified all five section word counts (150–400 words each).
**Learned:** Documenting the exact failure path of the `next/og` Yoga WASM crash and the `csv-import.ts` grouping edge case made clear how much more valuable end-to-end production probes and negative unit tests are than happy-path demos.
**Stuck on:** Waiting on user-provided demo video link and final decision/notes for `CUSTOMER_CONVERSATIONS.md`.
**Tomorrow:** Capture 3+ live production screenshots, finalize `README.md` with demo video link and 5 trade-offs, complete `CUSTOMER_CONVERSATIONS.md` status, and run a full pre-submission checklist audit.

## Day 6 — 2026-12-20
**Hours worked:** 0
**Shipped today:** Took a rest day away from code while waiting on external customer outreach replies and planning final polish for deadline day.
**Learned:** Separating heavy engineering into Days 1–4 left healthy margin before the final deadline.
**Stuck on:** N/A
**Tomorrow:** Capture live production screenshots, audit styling/cost-engine edge cases, finalize `README.md`, and run final deployment checks.

## Day 7 (Submission Day) — 2026-12-21
**Hours worked:** 2.5
**Shipped today:** Caught and fixed a missing `postcss.config.mjs` for Tailwind v4 production CSS compilation, captured 4 live desktop screenshots in `docs/screenshots/`, fixed a subtle ranking mismatch in `src/lib/cost-engine.ts` where non-caching models outranked caching-capable models before caching ran (added regression test #17 in `cost-engine.test.ts`), aligned token-input grid labels and `Verify rate` links, and authored `README.md` with 5 documented architectural trade-offs.
**Learned:** Visually inspecting real screenshots of the rendered app caught three bugs unit tests alone missed: missing PostCSS configuration in production CSS, an awkward table-cell wrap, and a mismatch between uncached downgrade sorting vs. post-cache Top-3 ranking.
**Stuck on:** Finalizing `CUSTOMER_CONVERSATIONS.md` (requires real user chat transcripts) and adding the user's recorded demo video link to `README.md`.
**Tomorrow:** Final submission before 11:59 PM IST deadline.
