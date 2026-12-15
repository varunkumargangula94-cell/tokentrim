import { describe, expect, it, beforeEach } from "vitest";
import {
  IntakeRequestSchema,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  parseAndValidateIntakeJson,
} from "../intake-schema";
import {
  canSpendLlmBudget,
  checkRateLimit,
  recordLlmSpend,
  resetRateLimitAndSpendForTest,
} from "../rate-limit";

describe("Plain-English Intake Schema Validation", () => {
  it("parses valid structured LLM JSON including markdown-fenced responses", () => {
    const raw = `\`\`\`json
    {
      "workloads": [
        {
          "label": "Support Bot",
          "currentModelId": "GPT-4-class",
          "requestsPerMonth": "40000",
          "avgInputTokens": 2800,
          "avgOutputTokens": 350,
          "taskType": "chat",
          "qualityRequirement": "good_enough",
          "repeatedPrefixShare": 0.65,
          "batchEligibleShare": 0,
          "inferredFields": ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"]
        }
      ],
      "summaryNote": "Estimated token counts for a standard support chatbot with a long system prompt."
    }
    \`\`\``;

    // Unknown model should fail strict schema validation so caller falls back safely
    const unknownRaw = raw.replace("GPT-4-class", "totally-unknown-model-99");
    expect(() => parseAndValidateIntakeJson(unknownRaw)).toThrow();

    const validRaw = raw.replace("GPT-4-class", "gpt-4o");
    const parsed = parseAndValidateIntakeJson(validRaw);
    expect(parsed.workloads).toHaveLength(1);
    expect(parsed.workloads[0]?.currentModelId).toBe("gpt-6.2-sol");
    expect(parsed.workloads[0]?.requestsPerMonth).toBe(40_000);
    expect(parsed.workloads[0]?.inferredFields).toContain("avgInputTokens");
  });

  it("rejects malformed JSON, missing workloads, or out-of-range token counts", () => {
    expect(() => parseAndValidateIntakeJson("not json at all")).toThrow();

    const badTokens = JSON.stringify({
      workloads: [
        {
          label: "Broken Job",
          currentModelId: "gpt-6.3-astra",
          requestsPerMonth: -50,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0,
          inferredFields: [],
        },
      ],
      summaryNote: "Invalid negative requests.",
    });

    expect(() => parseAndValidateIntakeJson(badTokens)).toThrow();
  });

  it("enforces max input description length on intake requests", () => {
    const tooShort = IntakeRequestSchema.safeParse({ description: "hi" });
    expect(tooShort.success).toBe(false);

    const tooLong = IntakeRequestSchema.safeParse({
      description: "a".repeat(MAX_INTAKE_DESCRIPTION_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);

    const ok = IntakeRequestSchema.safeParse({
      description:
        "We run a customer support bot on Claude Opus with 50k chats/month and a 2k system prompt.",
    });
    expect(ok.success).toBe(true);
  });
});

describe("Abuse Protection: Rate Limiting & $5/Day Hard Cap", () => {
  beforeEach(() => {
    resetRateLimitAndSpendForTest();
  });

  it("blocks requests exceeding per-IP rate limit and caps daily LLM spend at $5", () => {
    for (let i = 0; i < 10; i++) {
      expect(checkRateLimit("intake:1.2.3.4", 10, 60_000, 1_000_000).allowed).toBe(
        true
      );
    }
    const eleventh = checkRateLimit("intake:1.2.3.4", 10, 60_000, 1_000_000);
    expect(eleventh.allowed).toBe(false);
    expect(eleventh.retryAfterSeconds).toBeGreaterThan(0);

    expect(canSpendLlmBudget(0.01, "2026-12-15").allowed).toBe(true);
    recordLlmSpend(4.995, "2026-12-15");
    expect(canSpendLlmBudget(0.01, "2026-12-15").allowed).toBe(false);
    // Resets cleanly on next UTC day
    expect(canSpendLlmBudget(0.01, "2026-12-16").allowed).toBe(true);
  });
});
