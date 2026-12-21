import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, PROVIDER_LABELS, ProviderId } from "../models";
import {
  WorkloadLineInput,
  calculateAudit,
  calculateLineOptimization,
  computeUncachedCost,
} from "../cost-engine";

describe("Model Catalog Coverage", () => {
  it("includes at least 6 providers with flagship, mid-tier, and smallest coverage", () => {
    const providers = Object.keys(PROVIDER_LABELS) as ProviderId[];
    expect(providers.length).toBeGreaterThanOrEqual(6);

    for (const p of providers) {
      const models = MODEL_CATALOG.filter((m) => m.provider === p);
      expect(models.length).toBeGreaterThanOrEqual(2);
      const scales = new Set(models.map((m) => m.scale));
      expect(scales.has("flagship")).toBe(true);
      expect(scales.has("smallest")).toBe(true);
    }
  });
});

describe("Deterministic Cost Engine", () => {
  it("computes exact baseline monthly cost from published per-1M rates", () => {
    const line: WorkloadLineInput = {
      id: "line-1",
      label: "Support Chat",
      currentModelId: "gpt-6.3-astra", // $8/1M in, $40/1M out
      requestsPerMonth: 100_000,
      avgInputTokens: 2000, // 200M input tokens -> $1,600
      avgOutputTokens: 500, // 50M output tokens -> $2,000
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    const result = calculateLineOptimization(line);
    expect(result.baselineMonthlyCost).toBeCloseTo(3600, 4);
  });

  it("never double-counts levers: sum of lever savings equals total baseline minus optimized cost", () => {
    const line: WorkloadLineInput = {
      id: "line-2",
      label: "Nightly Classifier",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 3000,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.7, // 2,100 prefix tokens -> triggers caching
      batchEligibleShare: 1.0, // 100% batch eligible
    };

    const result = calculateLineOptimization(line);
    const leverSum =
      result.leverSavings.downgrade +
      result.leverSavings.caching +
      result.leverSavings.batch +
      result.leverSavings.routing +
      result.leverSavings.committedCapacity;

    expect(leverSum).toBeCloseTo(result.totalMonthlySavings, 6);
    expect(result.baselineMonthlyCost - result.optimizedMonthlyCost).toBeCloseTo(
      leverSum,
      6
    );
    expect(result.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
    // Caching savings must NOT exceed the post-downgrade cost!
    expect(result.leverSavings.caching).toBeLessThanOrEqual(result.afterDowngradeCost);
  });

  it("applies caching on the recommended model rather than the replaced expensive model", () => {
    const line: WorkloadLineInput = {
      id: "line-3",
      label: "RAG Pipeline",
      currentModelId: "gpt-6.3-astra", // $8/1M input
      requestsPerMonth: 50_000,
      avgInputTokens: 4000,
      avgOutputTokens: 400,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5, // 2000 tokens
      batchEligibleShare: 0,
    };

    const result = calculateLineOptimization(line);
    expect(result.recommendedModel.id).not.toBe("gpt-6.3-astra");
    // Uncached prefix on Astra would be $800; on recommended model it's far smaller
    expect(result.leverSavings.caching).toBeLessThan(200);
    expect(result.afterDowngradeCost - result.leverSavings.caching).toBeCloseTo(
      result.afterCachingCost,
      6
    );
  });

  it("skips prompt caching when repeated prefix is below provider minimum threshold", () => {
    const line: WorkloadLineInput = {
      id: "line-4",
      label: "Short Tagging",
      currentModelId: "claude-opus-5-5",
      requestsPerMonth: 10_000,
      avgInputTokens: 400, // 50% of 400 = 200 tokens < 1024 minimum
      avgOutputTokens: 50,
      taskType: "classification_extraction",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    };

    const result = calculateLineOptimization(line);
    // Even if recommended model supports caching, 200 tokens < 1024 minimum
    expect(result.leverSavings.caching).toBe(0);
    expect(result.cachingSkippedReason).toBeTruthy();
  });

  it("honestly classifies savings under $50/month as low_savings instead of inventing savings", () => {
    const line: WorkloadLineInput = {
      id: "line-5",
      label: "Hobby Bot",
      currentModelId: "llama-3.2-3b-instruct", // Already cheapest ($0.06/1M)
      requestsPerMonth: 5_000,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    const audit = calculateAudit([line]);
    expect(audit.totals.baselineMonthlyCost).toBeLessThan(1);
    expect(audit.totals.totalMonthlySavings).toBeLessThan(50);
    expect(audit.tierBanner).toBe("low_savings");
    expect(audit.lines[0]?.leverSavings.downgrade).toBe(0);
  });

  it("surfaces high_savings banner when total monthly savings >= $1,000", () => {
    const lines: WorkloadLineInput[] = [
      {
        id: "line-6a",
        label: "Enterprise Support",
        currentModelId: "gpt-6.3-astra",
        requestsPerMonth: 100_000,
        avgInputTokens: 2500,
        avgOutputTokens: 600,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 0.2,
      },
      {
        id: "line-6b",
        label: "Nightly Summarizer",
        currentModelId: "claude-opus-5-5",
        requestsPerMonth: 80_000,
        avgInputTokens: 3000,
        avgOutputTokens: 500,
        taskType: "summarisation",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.4,
        batchEligibleShare: 1.0,
      },
    ];

    const audit = calculateAudit(lines);
    expect(audit.totals.totalMonthlySavings).toBeGreaterThanOrEqual(1000);
    expect(audit.totals.totalAnnualSavings).toBeCloseTo(
      audit.totals.totalMonthlySavings * 12,
      4
    );
    expect(audit.tierBanner).toBe("high_savings");
  });

  it("returns up to 3 ranked model options and respects context window limits", () => {
    const line: WorkloadLineInput = {
      id: "line-7",
      label: "Long-Context Code Review",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 10_000,
      avgInputTokens: 150_000, // Exceeds 64K / 100K / 128K models!
      avgOutputTokens: 4_000,
      taskType: "code_generation",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    };

    const result = calculateLineOptimization(line);
    expect(result.topOptions.length).toBeGreaterThanOrEqual(1);
    expect(result.topOptions.length).toBeLessThanOrEqual(3);
    expect(result.recommendedModel.contextWindow).toBeGreaterThanOrEqual(154_000);
    // Verify computeUncachedCost helper handles zero safely
    expect(computeUncachedCost(result.currentModel, 0, 1000, 1000)).toBe(0);
  });

  it("ensures recommended model is always the #1 cheapest option in Top 3 post-cache/post-batch", () => {
    const line: WorkloadLineInput = {
      id: "line-8",
      label: "Support Bot With Heavy Caching",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 45_000,
      avgInputTokens: 2600,
      avgOutputTokens: 380,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.65,
      batchEligibleShare: 0,
    };

    const result = calculateLineOptimization(line);
    expect(result.topOptions[0]?.isRecommended).toBe(true);
    expect(result.topOptions[0]?.model.id).toBe(result.recommendedModel.id);
    expect(result.leverSavings.caching).toBeGreaterThan(0);
  });
});
