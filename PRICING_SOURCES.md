# Official LLM Pricing Sources

All per-token, prompt-caching, and batch API prices in TokenTrim's deterministic cost engine were verified against official provider pricing pages on **2026-12-15**. All rates are in USD per 1 million tokens.

## OpenAI
- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- gpt-6.1-terra: input $1.00 / output $5.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- Prompt caching (gpt-6.3-astra): write $10.00 / read $0.40 per 1M tokens (30m TTL, 1,024+ token prefix) — https://platform.openai.com/docs/pricing — checked 2026-12-15
- Prompt caching (gpt-6.2-sol): write $2.50 / read $0.10 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- Prompt caching (gpt-6.1-terra): write $1.25 / read $0.05 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- Prompt caching (gpt-6-luna): write $0.125 / read $0.01 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-15
- Batch API: 50% discount on input, output, and cached input tokens (24h window) — https://platform.openai.com/docs/pricing — checked 2026-12-15

## Anthropic
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens (<=100K context) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Prompt caching (claude-opus-5-5): write $5.00 / read $0.20 per 1M tokens (5m TTL, 1,024+ token prefix) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Prompt caching (claude-sonnet-5-5): write $2.50 / read $0.10 per 1M tokens (5m TTL) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Prompt caching (claude-haiku-5-5): write $0.125 / read $0.01 per 1M tokens (5m TTL) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Message Batch API: 50% discount on standard & cached token rates (stacks with caching) — https://www.anthropic.com/pricing — checked 2026-12-15

## Google (Gemini)
- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- gemini-4-hydrogen: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- gemini-3.8-flash: input $0.75 / output $3.75 per 1M tokens (introductory rate through 2026-12-31) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- gemini-2.5-flash-lite: input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching (gemini-4-carbon): write $4.00 / read $0.20 per 1M tokens (implicit/explicit context caching) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching (gemini-4-hydrogen): write $1.50 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching (gemini-3.8-flash): write $0.75 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching (gemini-2.5-flash-lite): write $0.10 / read $0.01 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Batch API: 50% discount on standard input & output rates — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15

## Mistral AI
- mistral-large-4: input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- mistral-small-4: input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- ministral-3-3b: input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- Prompt caching (mistral-large-4): write $0.70 / read $0.07 per 1M tokens (90% read discount on La Plateforme) — https://mistral.ai/pricing — checked 2026-12-15
- Prompt caching (mistral-small-4, ministral-3-3b): not modeled (standard input $0.15 / $0.10 applied) — https://mistral.ai/pricing — checked 2026-12-15
- Batch API: 50% discount on La Plateforme asynchronous batch jobs (24h window) — https://mistral.ai/pricing — checked 2026-12-15

## DeepSeek
- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens (standard peak rate) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- deepseek-flash: input $0.30 / output $1.20 per 1M tokens (DeepSeek-V4.1-Flash standard peak rate) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Prompt caching (deepseek-v4-pro): write $1.32 / read $0.044 per 1M tokens (automatic context caching, peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Prompt caching (deepseek-flash): write $0.30 / read $0.006 per 1M tokens (automatic context caching, peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Asynchronous / Off-peak scheduling: 50% off peak rates during off-peak UTC windows (modeled as DeepSeek's 24h-deferrable batch-equivalent discount) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Catalog note: As of 2026-12-15, DeepSeek's official API lists two active endpoints (`deepseek-v4-pro` flagship and `deepseek-flash` lightweight/mid-tier).

## Together AI (Hosted Open-Weight Llama)
- llama-4-maverick (meta-llama/Llama-4-Maverick-17B-128E-Instruct): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- llama-4-scout (meta-llama/Llama-4-Scout-17B-16E-Instruct): input $0.18 / output $0.59 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- llama-3.2-3b-instruct (meta-llama/Llama-3.2-3B-Instruct-Turbo): input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- Prompt caching: not available on serverless open-weight endpoints (modeled as 0% cache discount) — https://www.together.ai/pricing — checked 2026-12-15
- Batch API: 50% discount on eligible Together Batch API serverless jobs — https://www.together.ai/pricing — checked 2026-12-15

## Meterline Committed Capacity (Assignment Assumption)
- Committed capacity discount: flat 20% off remaining optimized spend across all providers — Meterline product specification — checked 2026-12-15
