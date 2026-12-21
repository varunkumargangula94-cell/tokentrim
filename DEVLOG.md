# Development Log (`DEVLOG.md`)

Chronological engineering log for **TokenTrim** (also mirrored in daily format in `BUILD_LOG.md`).

- **2026-12-15 (Day 1):** Scaffolded Next.js 15 + TypeScript + Tailwind v4 + Vitest + GitHub Actions CI. Verified live December 2026 pricing across 6 providers (19 models) in `PRICING_SOURCES.md` and `MODEL_TIERS.md`. Implemented the deterministic sequential cost engine (`src/lib/cost-engine.ts`) with 8 unit tests proving zero double-counting.
- **2026-12-16 (Day 2):** Built `/api/intake` (`gemini-3.5-flash-lite` + Zod schema + alias mapping + manual fallback), IP rate limiting + persistent Neon Postgres `$5/day` spend cap (`llm_daily_spend`), `/api/reports` (Neon storage + Resend email delivery), PII-stripped `/r/[id]` share page + dynamic `1200x630` Open Graph PNG, and full UI (`TokenTrimApp`, `ResultsDashboard`, `LeverWaterfallChart`). Deployed to Vercel (`https://tokentrim-chi.vercel.app/`).
- **2026-12-17 (Day 3):** Added OpenAI/Anthropic Usage CSV import (`src/lib/csv-import.ts` + 3 tests, total 16 tests) and authored `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, and `METRICS.md`.
- **2026-12-18 (Day 4):** Added inline `≈words` token approximations and official pricing `Verify rate` links inside Top-3 comparisons.
- **2026-12-19 (Day 5):** Authored `RETRO.md` (5 engineering reflections + AI disclosure) and updated `BUILD_LOG.md`.
- **2026-12-20 (Day 6):** Rest day (`0` coding hours).
- **2026-12-21 (Day 7):** Fixed Tailwind v4 production compilation (`postcss.config.mjs` + CSS cache bust), aligned downgrade ranking with post-cache effective costs (+ regression test #17), captured 4 screenshots (`docs/screenshots/`) and a 37s live walkthrough MP4 (`docs/demo/tokentrim-demo.mp4`), finalized `README.md`, `CUSTOMER_CONVERSATIONS.md`, and `DEVLOG.md`. All CI checks (`lint`, `typecheck`, 17/17 tests) passing on `main`.
