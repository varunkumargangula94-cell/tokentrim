# Model Quality Tiers & Benchmark Sources

TokenTrim groups models into three quality tiers (`frontier`, `mid`, `small`) **per task type** rather than using a single global score. A model that is `mid` for complex agentic tool-use can still qualify as `frontier`-equivalent for deterministic classification or extraction.

## Tier Definitions
- **`frontier` (Tier 3):** Top-decile reasoning, multi-step planning, complex code synthesis, and nuanced tone/instruction adherence. Meets `"must stay frontier"`.
- **`mid` (Tier 2):** High-reliability production workhorse. Strong instruction following and structured output, trading a minor edge on hard multi-step reasoning for 3x–10x lower cost. Meets `"good enough is fine"`.
- **`small` (Tier 1):** Ultra-low-latency, high-throughput model suitable for classification, entity extraction, routing, and simple summaries. Meets `"cheapest that works"`.

---

## Per-Task Quality Matrix & Primary Sources

### 1. Code Generation & Agentic / Multi-Step
| Model | Code Tier | Agentic Tier | Primary Evidence Source |
| :--- | :--- | :--- | :--- |
| `gpt-6.3-astra` | `frontier` | `frontier` | Artificial Analysis Coding & Agentic Index — https://artificialanalysis.ai/leaderboards/models |
| `claude-opus-5-5` | `frontier` | `frontier` | Anthropic Claude 5.5 Benchmarks & SWE/Agentic evals — https://www.anthropic.com/pricing |
| `gemini-4-carbon` | `frontier` | `frontier` | Google Gemini 4 Model Benchmarks — https://ai.google.dev/gemini-api/docs/models |
| `deepseek-v4-pro` | `frontier` | `mid` | BenchLM & DeepSeek V4 Pro Technical Card — https://api-docs.deepseek.com |
| `gpt-6.2-sol` | `mid` | `mid` | OpenAI Model Tier Documentation — https://platform.openai.com/docs/models |
| `claude-sonnet-5-5` | `frontier` | `frontier` | Claude 5.5 Coding & Tool-Use Benchmarks — https://platform.claude.com/docs/en/about-claude/models |
| `gemini-4-hydrogen` | `mid` | `mid` | Gemini 4 Family Overview — https://ai.google.dev/gemini-api/docs/models |
| `mistral-large-4` | `mid` | `mid` | Mistral Large 4 Enterprise Benchmarks — https://mistral.ai/news |
| `llama-4-maverick` | `mid` | `mid` | Artificial Analysis Open-Weights Leaderboard — https://artificialanalysis.ai/leaderboards/models |
| `gpt-6.1-terra` | `mid` | `small` | OpenAI Models Overview — https://platform.openai.com/docs/models |
| `gemini-3.8-flash` | `mid` | `mid` | Google AI Studio Benchmarks — https://ai.google.dev/gemini-api/docs/models |
| `deepseek-flash` | `mid` | `small` | DeepSeek V4.1-Flash Technical Docs — https://api-docs.deepseek.com |
| `llama-4-scout` | `small` | `small` | Meta Llama 4 / Together AI Serverless Docs — https://www.together.ai/models |
| `mistral-small-4` | `small` | `small` | Mistral La Plateforme Model Catalog — https://mistral.ai/pricing |
| `gpt-6-luna` | `small` | `small` | OpenAI Lightweight Tier Docs — https://platform.openai.com/docs/models |
| `claude-haiku-5-5` | `small` | `small` | Anthropic Haiku Tier Docs — https://platform.claude.com/docs/en/about-claude/models |
| `gemini-2.5-flash-lite` | `small` | `small` | Gemini Flash-Lite Docs — https://ai.google.dev/gemini-api/docs/models |
| `ministral-3-3b` | `small` | `small` | Mistral Edge Models Docs — https://mistral.ai/pricing |
| `llama-3.2-3b-instruct` | `small` | `small` | Meta Llama 3.2 Benchmark Card — https://www.together.ai/models |

### 2. Chat, RAG / Q&A, Summarisation
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `claude-sonnet-5-5`, `gemini-4-carbon`, `deepseek-v4-pro`, `mistral-large-4` (for RAG/Summarisation, where `mistral-large-4` and `deepseek-v4-pro` achieve parity with top proprietary models at <20% cost per Artificial Analysis RAG/long-context evaluations).
- **Mid:** `gpt-6.2-sol`, `gpt-6.1-terra`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `deepseek-flash`, `llama-4-maverick`, `llama-4-scout` (RAG/Summarisation).
- **Small:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `mistral-small-4`, `ministral-3-3b`, `llama-3.2-3b-instruct`.

### 3. Classification & Extraction
- **Why most frontier models are overkill here:** Structured labeling, sentiment tagging, and JSON field extraction saturate quickly above `mid` capability; `small` models with constrained schemas routinely match frontier accuracy at 20x–80x lower cost.
- **Frontier-rated for strict edge-case extraction:** `gpt-6.3-astra`, `claude-opus-5-5`, `claude-sonnet-5-5`, `gemini-4-carbon`, `gemini-4-hydrogen`, `deepseek-flash`, `gpt-6-luna` (OpenAI's lightweight structured output model).
- **Small-rated (recommended for `good_enough` & `cheapest_that_works`):** `gemini-2.5-flash-lite`, `claude-haiku-5-5`, `mistral-small-4`, `ministral-3-3b`, `llama-3.2-3b-instruct`, `llama-4-scout`.

---

## Where Engineering Judgment Was Applied
1. **`claude-sonnet-5-5` in `frontier` for Coding & Agentic work:** While `claude-opus-5-5` and `gpt-6.3-astra` sit at the absolute top of open-ended reasoning benchmarks, `claude-sonnet-5-5` consistently matches or stays within 1–2% on tool-calling and SWE-style code benchmarks while costing half as much ($2/$10 vs $4/$20). Placing it in `frontier` for `code_generation` and `agentic_multistep` gives engineers a realistic upgrade/downgrade path without forcing a 2x spend penalty.
2. **Task-specific elevation for `classification_extraction`:** Placing `deepseek-flash` and `gpt-6-luna` in `mid`/`frontier`-capable tiers for classification reflects real production behavior: schema-constrained JSON classification does not benefit from 400B+ parameter reasoning overhead.
3. **DeepSeek `batchDiscount` equivalence:** DeepSeek bills a flat 50% off-peak rate rather than a separate Batch API queue. In our engine, traffic marked as "can wait up to 24 hours" qualifies for that 50% discount by scheduling batch jobs during DeepSeek's off-peak UTC windows (`01:00–04:00` and `06:00–10:00` excluded, i.e., 17 hours/day).
4. **Open-weight serverless cache exclusion:** While Together AI offers dedicated endpoints, serverless Llama endpoints do not expose guaranteed cross-request KV prefix caching discounts, so we conservatively model `supportsPromptCaching: false` for Together AI to avoid over-promising savings.
