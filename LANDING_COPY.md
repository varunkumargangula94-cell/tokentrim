# Landing Copy (TokenTrim by Meterline)

## Hero Headline (7 words)
**Cut your LLM bill without cutting quality.**

## Subheadline (24 words)
Audit your AI workloads in 30 seconds. See exact savings from model right-sizing, prompt caching, batching, routing, and Meterline committed capacity.

## Primary CTA Copy
- **Hero / Calculator CTA:** `Calculate My LLM Savings`
- **AI Intake CTA:** `Parse Workload with AI`
- **High-Savings Lead CTA (`>$1,000/mo`):** `Save Report & Book Meterline Call`
- **Low-Savings Honest CTA (`<$50/mo`):** `Notify me when prices drop`

## Social Proof Block
> **[MOCKED FOR ASSIGNMENT — replace with verified user quotes post-launch]**
>
> *"We were spending $4,200/month sending support ticket tagging to a flagship model. TokenTrim showed us how batching + a mid-tier switch cut that line by 88% in ten minutes."*
> — **Rohan M., Founding Engineer at SupportPulse** *(Mocked)*
>
> *"Every pricing calculator I've tried guesses numbers. Seeing prompt caching skipped on our short prompt made me actually trust the rest of the math."*
> — **Elena K., Head of AI at DocFlow** *(Mocked)*

## FAQ (5 Real Questions)

1. **Is my data stored?**
   Nothing is stored on our servers while you test workloads or run calculations—your form inputs stay solely in your browser's `localStorage`. When you explicitly enter your email to save or share a report, we store the workload snapshot in Postgres and strip your email and company name completely from the public share URL.

2. **How accurate is this?**
   Every dollar calculation runs in deterministic TypeScript against official provider rate cards checked December 15, 2026 (`PRICING_SOURCES.md`). Our AI parser only converts plain-English descriptions into editable numbers and never calculates prices. Caching, batching, routing, and Meterline's 20% committed discount are applied strictly sequentially so savings are never double-counted.

3. **Why did prompt caching show $0 on one of my workloads?**
   Major providers (OpenAI, Anthropic, Google) require a minimum repeated prefix—typically 1,024 tokens—before prompt caching activates. If your repeated system prompt is shorter than that threshold, or if you run on serverless open-weight endpoints without prefix cache billing, TokenTrim skips cache savings instead of inflating your report.

4. **How do you decide which cheaper models meet my quality bar?**
   Models are grouped into quality tiers (`frontier`, `mid`, `small`) **per task type** rather than by a single generic score. A lightweight model can match frontier accuracy on structured ticket classification while remaining restricted on multi-step agentic reasoning or complex code generation.

5. **What does Meterline actually do?**
   Meterline sells committed-use LLM API capacity at a flat 20% discount off list rates and operates a routing gateway that sends easy turns to lightweight models automatically. TokenTrim is Meterline's free, open-methodology audit tool—if your stack has under $50/month in savings, we'll tell you honestly rather than pitch a migration.
