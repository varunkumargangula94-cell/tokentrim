# Product Metrics Plan

## North Star Metric
**Qualified High-Savings Reports Saved (`>$1,000/month` potential savings with email captured)**

**Why this metric (and not DAU):** An LLM cost optimizer is an episodic, high-intent tool—an engineering team runs it 2–4 times a year when bills spike or models launch. Optimizing for Daily Active Users would reward superficial fidgeting rather than real economic impact. A saved high-savings report proves two things simultaneously: (1) a real buyer experienced enough value and trust in our math to save/share the breakdown, and (2) Meterline gained a high-intent sales lead whose monthly spend justifies committed-capacity onboarding.

## Three Input Metrics That Drive It
1. **Landing-to-Calculated Audit Rate (%):** Share of visitors who go beyond reading the hero to running an actual cost breakdown via plain-English intake, CSV upload, or manual builder. Target: **>= 45%**.
2. **AI-Intake Confirmation Rate (%):** Share of plain-English parses where the user reviews the `"AI-inferred"` badges and clicks **Confirm & Calculate** rather than abandoning during token estimation. Target: **>= 75%**.
3. **Post-Result Save & Share Rate (%):** Share of completed audits that convert into a saved/emailed report or copied `/r/[id]` share link. Target: **>= 18%** overall, **>= 25%** among `>$1,000/mo` stacks.

## What We Would Instrument First
Before adding complex analytics, instrument four funnel events in PostHog/Vercel Analytics tied to an anonymous session ID:
1. `intake_submitted` (`mode`: `"ai"` | `"csv"` | `"preset"` | `"manual"`, `fallback_triggered`: boolean)
2. `audit_calculated` (`line_count`, `tier_banner`: `"high_savings"` | `"moderate_savings"` | `"low_savings"`)
3. `report_saved` (`tier_banner`, `alert_only`: boolean, `has_company_name`: boolean)
4. `public_report_viewed` (`report_id`, `referrer`) to measure viral K-factor from shared `/r/[id]` cards.

## Decision Threshold to Change Direction
- **Trigger:** If across the first **250 completed `high_savings` audits**, post-result email save conversion sits **below 8%** (or Meterline call-booking rate from saved emails is **below 10%**), the bottleneck is **output trust or missing proof**, not top-of-funnel traffic.
- **Pivot action:** Replace static tier explanations with a **Live Side-by-Side Spot Check** (letting users run one real prompt on their current model vs. the recommended model) and add direct OpenAI/Anthropic billing API read-only sync so teams verify quality and spend with zero manual estimation.
