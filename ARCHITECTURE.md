# TokenTrim Architecture

## 1. System Diagram

```mermaid
flowchart TD
    U[Visitor Browser / Mobile] -->|"1. Plain-English Text"| API_IN["POST /api/intake\n(Next.js Route Handler)"]
    U -->|"1b. Manual Form / Usage CSV"| STATE["React State + localStorage"]
    API_IN -->|"IP Rate Limit + 2k char limit"| RL["rate-limit.ts"]
    API_IN -->|"Check $5/day global cap"| DB_CAP["Neon Postgres:\nllm_daily_spend"]
    API_IN -->|"Structured JSON prompt (12s timeout)"| GEM["Gemini 3.5 Flash-Lite"]
    GEM -->|"JSON response"| ZOD["intake-schema.ts\n(Alias Map + Zod Validation)"]
    ZOD -->|"Valid -> Review & Edit Staging"| STATE
    ZOD -->|"Fail / Timeout / Cap Hit -> Manual Fallback"| STATE
    STATE -->|"2. Confirmed Workloads"| ENGINE["cost-engine.ts\n(100% Deterministic TypeScript)"]
    ENGINE -->|"3. Breakdown + Waterfall + Top 3"| UI["ResultsDashboard + SVG Chart"]
    UI -->|"4. Email + Optional Lead Info"| API_REP["POST /api/reports"]
    API_REP -->|"Recompute server-side + Save PII"| DB_REP["Neon Postgres:\naudit_reports"]
    API_REP -->|"Send Report Link"| RESEND["Resend Transactional Email"]
    API_REP -->|"Return /r/[id]"| PUB["SSR Public Page /r/[id]\n(PII Stripped)"]
    PUB -->|"Dynamic 1200x630 PNG"| OG["/r/[id]/opengraph-image\n(next/og ImageResponse)"]
```

## 2. Data Flow: Plain-English Input to Final Report
1. **Intake & Parsing:** The visitor enters a plain-English workload description (max 2,000 chars) or uploads a usage CSV from OpenAI/Anthropic. Plain-English requests hit `POST /api/intake`.
2. **Guardrails:** The route checks per-IP sliding-window limits (10 req / 15 min) and verifies both in-memory and Neon-persisted daily LLM spend against the `$5.00/day` hard ceiling.
3. **Structured Extraction & Human Review:** Gemini 3.5 Flash-Lite returns JSON (`responseMimeType: "application/json"`), which is normalized via `MODEL_ALIAS_MAP` and validated strictly with Zod. Extracted lines—with `inferredFields` marked `"AI-inferred"`—are staged in the browser so the user reviews and edits assumptions **before** any cost runs.
4. **Deterministic Cost Calculation:** Confirmed workloads execute locally in `src/lib/cost-engine.ts` in strict non-overlapping order (Model Downgrade → Prompt Caching → Batch/Off-Peak → Easy-Turn Routing → Meterline 20% Committed Capacity).
5. **Lead Capture & Share Loop:** Only after viewing results can the user enter their email to persist the report in Neon Postgres (`POST /api/reports`, which recomputes costs server-side to prevent client tampering), trigger a Resend email, and receive a PII-stripped public URL `/r/[id]` with a dynamic PNG Open Graph card.

## 3. Why This Stack
- **Next.js 15 App Router + TypeScript (strict):** Unifies SSR public share pages (`/r/[id]`), dynamic PNG OG rendering (`next/og`), API routes, and a compact React client bundle (135 kB First Load JS -> Mobile Lighthouse 99 Performance / 100 Accessibility).
- **Tailwind CSS v4 + Custom SVG Charts:** Avoids heavy charting libraries or prebuilt dashboard bloat while giving precise `tabular-nums` typography.
- **Neon Serverless Postgres (`pg`) + Resend:** Real persistent storage and real email delivery with zero-config Vercel compatibility and clean SQL portability.
- **Gemini 3.5 Flash-Lite:** Fast (~700ms) JSON extraction at sub-cent cost per audit.

## 4. Bounding LLM Cost & Latency
- **Cost:** Input capped at 2,000 chars, output capped at 1,200 tokens, per-IP rate limit (10/15m), and dual-layer `$5.00/day` hard spend cap persisted in `llm_daily_spend`. When hit or AI is off, the app degrades cleanly to manual + CSV mode.
- **Latency:** `AbortSignal.timeout(12_000)` prevents hanging serverless workers; cost recalculations run synchronously in <1ms on the client.

## 5. Scaling to 10,000 Reports / Day
1. **Distributed Rate Limiting:** Replace single-instance in-memory IP buckets with Upstash Redis sliding windows so limits hold across all serverless edge POPs.
2. **Database Pooling & Caching:** Route `pg` queries through Neon's built-in PgBouncer pooler and add `Cache-Control: public, s-maxage=3600` on `/r/[id]` and `/r/[id]/opengraph-image` since saved audit snapshots are immutable.
3. **Async Email Queue:** Move Resend delivery off the `POST /api/reports` critical path onto a lightweight queue (Inngest / Upstash QStash) with retries.
4. **Intake Deduplication:** Hash normalized plain-English descriptions in Redis (TTL 24h) so repeated sample/preset prompts skip LLM calls altogether.
