# TokenTrim — LLM Cost Optimizer by Meterline

TokenTrim is a free, zero-login LLM cost audit tool built for founding engineers, AI leads, and startup CTOs who pick a frontier model at launch and end up overpaying by 50–85% every month. Describe your production workloads in plain English, upload an OpenAI/Anthropic usage CSV, or configure lines manually to get an instant, non-overlapping savings breakdown across model right-sizing, prompt caching, 24-hour batch/off-peak pricing, easy-turn routing, and Meterline committed capacity—complete with a PII-stripped shareable report URL and dynamic Open Graph card.

**Live Deployed App:** [https://tokentrim-chi.vercel.app](https://tokentrim-chi.vercel.app/)
**Demo Video (37s Live Production Walkthrough):** [Watch `tokentrim-demo.mp4`](docs/demo/tokentrim-demo.mp4) ([GitHub Video View](https://github.com/varunkumargangula94-cell/tokentrim/blob/main/docs/demo/tokentrim-demo.mp4)) — shows plain-English AI intake, `"AI-inferred"` human review, deterministic sequential savings waterfall, Top-3 comparison, Resend email save, and PII-stripped public `/r/[id]` share card.

---

## Screenshots

### 1. Hero & Plain-English AI Intake
![Hero and Plain-English AI Intake](docs/screenshots/01-hero-intake.png)

### 2. Savings Headline, Meterline Call Trigger & Sequential Lever Waterfall
![Results and Lever Waterfall Chart](docs/screenshots/02-results-waterfall.png)

### 3. Per-Workload Breakdown & Top 3 Model Comparison
![Per-Workload Breakdown and Top 3 Comparison](docs/screenshots/03-top3-comparison.png)

### 4. Multi-Line Workload Builder & Usage CSV Import
![Multi-Line Workload Builder and CSV Import](docs/screenshots/04-workload-builder.png)

---

## Decisions (5 Trade-offs Made & Why)

1. **Sequential Deterministic Waterfall vs. Additive Discounts:**
   Instead of summing percentage discounts independently (which overstates savings by double-counting prompt caching on an already-replaced frontier model), TokenTrim applies levers strictly in order (`Downgrade -> Caching -> Batch -> Routing -> Meterline 20%`). We gave up slightly flashier headline percentages in exchange for exact mathematical integrity (`sum(levers) === baseline - optimized`).
2. **Post-Cache/Post-Batch Ranking for Model Downgrade:**
   Ranking downgrade candidates solely on uncached list rates initially caused a non-caching open-weight model (`Llama 4 Maverick`) to beat a caching-capable model (`DeepSeek V4.1 Flash`) even when prefix sharing was 65%. We switched downgrade selection to compare post-cache, post-batch effective cost while keeping non-negative lever attribution—ensuring the `#1 Recommended` model is always the cheapest Top-3 option.
3. **LLM Strictly Confined to Plain-English Parsing (`gemini-3.5-flash-lite`):**
   We kept AI completely out of pricing math and recommendations, using an enumerated prompt + deterministic alias map + Zod schema + mandatory human review of `"AI-inferred"` badges before calculation. If the AI endpoint fails, hits the `$5/day` cap, or is toggled off, the manual builder and CSV importer still work end-to-end.
4. **Dual-Layer `$5/day` Spend Guardrail (In-Memory + Neon Postgres):**
   In-memory IP rate limiting handles bursts with zero latency, while Neon Postgres (`llm_daily_spend`) persists cumulative daily LLM spend atomically across Vercel serverless cold starts so visitors cannot bypass the `$5/day` hard ceiling.
5. **Zero-Bloat Custom SVG/CSS Charts & `next/og` vs. Heavy Libraries:**
   Avoiding external chart packages and dashboard templates kept the `/` First Load JS bundle at `137 kB` (achieving Mobile Lighthouse **99 Performance / 100 Accessibility / 100 Best Practices**) and eliminated extra runtime dependencies.

---

## Quick Start

### 1. Install & Run Locally
```bash
git clone https://github.com/varunkumargangula94-cell/tokentrim.git
cd tokentrim
npm install
cp .env.example .env.local
# Fill in GEMINI_API_KEY, DATABASE_URL, and RESEND_API_KEY in .env.local
npm run dev
```

### 2. Run Lint, Type-Check, Tests & Build
```bash
npm run lint
npm run typecheck
npm test        # 17 automated tests (Vitest)
npm run build
```

### 3. Environment Variables
| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | For AI intake | Server-side key for `gemini-3.5-flash-lite` plain-English parser |
| `DISABLE_AI_INTAKE` | Optional | Set `"true"` to force manual/CSV fallback mode |
| `LLM_DAILY_SPEND_CAP_USD` | Optional | Hard daily spend ceiling across visitors (capped at `5.00`) |
| `DATABASE_URL` | For persistence | Postgres connection string (Neon / Supabase); tables auto-initialize on first query |
| `RESEND_API_KEY` | For email | Resend API key for transactional audit link delivery |
| `RESEND_FROM_EMAIL` | Optional | Sender address (defaults to `TokenTrim <onboarding@resend.dev>`) |
| `NEXT_PUBLIC_APP_URL` | Production | Canonical deployment origin (`https://tokentrim-chi.vercel.app`) |

### 4. Deploy to Vercel
Import the GitHub repository into Vercel, add the environment variables above under **Project Settings → Environment Variables**, and deploy. `audit_reports` and `llm_daily_spend` initialize automatically in Postgres (or run `supabase-schema.sql` manually).
