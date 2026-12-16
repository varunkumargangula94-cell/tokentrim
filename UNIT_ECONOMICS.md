# Unit Economics (TokenTrim -> Meterline)

## 1. Customer Value to Meterline (LTV)
Assume Meterline targets Seed-to-Series-A teams spending **$4,500/month** at standard provider list rates before optimization:
- **Post-optimization spend routed through Meterline:** Assume right-sizing, caching, and batching cut list spend by ~20–35% before committed discounts, leaving **$3,200/month** in ongoing Meterline-managed API volume (after the 20% committed-use discount, **$38,400/year gross billings per customer**).
- **Meterline Blended Gross Margin:** Meterline purchases wholesale committed capacity at 30–35% below retail and passes a flat 20% discount to customers, retaining a **~18% blended net margin** on committed capacity + routing fees = **$576/month gross profit** (**$6,912/year** net revenue per customer).
- **Retention & LTV:** Assuming conservative B2B infrastructure **18-month average customer lifetime** (5.5% monthly logo churn or expansion offsetting churn):
  - **Gross Profit LTV = $576 × 18 = $10,368 per converted customer.**

## 2. Customer Acquisition Cost (CAC) by Channel
All Week-1–4 channels are organic/founder-led, so CAC consists of engineering/content time + marginal infra (`$0.002` Gemini intake + Neon/Resend free/base tiers):
- **Show HN / Product Hunt Launches:** ~12 hours prep ($600 imputed founder time) yielding ~250 audits and 1–2 closed customers -> **~$350–$600 CAC**.
- **Open-Source Pricing Repo / SEO:** Low ongoing maintenance (~$100/mo equivalent) -> **~$150 CAC** at steady state.
- **X Cold Teardowns & Founder Outreach:** ~6 hours/week ($300) yielding 1 customer/month -> **~$300 CAC**.
- **Sales-Assisted Closing Cost:** 30-minute discovery call + onboarding support per closed deal (~$150–$250 AE/founder time).
- **Blended Fully-Loaded CAC:** **~$550 per paying customer** -> **LTV:CAC = 18.8x**, **Payback period < 1 month**.

## 3. Funnel Conversion Math
To acquire **1 paying Meterline customer** from TokenTrim:
- **Report completed -> Email saved:** **18%** (no login gate keeps top-of-funnel high; saving/sharing drives email capture)
- **Saved report -> High-savings qualified (`>$1,000/mo`):** **28%**
- **Qualified lead -> Meterline call booked:** **35%**
- **Call booked -> Paying customer:** **30%**
- **End-to-end Report-to-Paid rate:** `0.18 × 0.28 × 0.35 × 0.30` = **0.53%** (roughly **1 paying customer per 189 completed audits**).
- Even if real conversion drops by half (`0.26%`, 1 customer per 385 audits), infra + LLM cost per 385 audits is `< $1.50` (`$0.002` × 385), keeping unit economics strongly profitable.

## 4. Path to $1M ARR in 18 Months
- **Net-Revenue Basis ($6,912/yr net margin per customer):** Meterline needs **145 active paying customers** (`145 × $6,912 = $1,002,240` net ARR).
  *(Note: On a gross billings basis of `$38,400/yr`, `$1M` GMV requires only 26 customers; we plan conservatively against **net margin ARR**.)*
- **What must be true to hit 145 net customers in 18 months:**
  1. At `0.53%` report-to-paid conversion, TokenTrim alone must generate **~27,400 completed audits** over 18 months (~1,520 audits/month average, ramping from 400 in Month 1 to 2,500+/month via SEO, OSS pricing repo backlinks, and viral `/r/[id]` OG shares).
  2. **Viral K-factor >= 0.15:** At least 15% of public `/r/[id]` shares on Slack/X bring in a new team that runs an audit.
  3. **Expansion & Mid-Market Tier:** Closing just 15 larger customers (`$15k/mo` spend -> `$2,700/mo` net profit) cuts the required logo count from 145 to ~95.
