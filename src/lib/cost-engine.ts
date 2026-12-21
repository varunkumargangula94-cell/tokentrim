import {
  MODEL_CATALOG,
  ModelSpec,
  QualityRequirement,
  REQUIRED_TIER_BY_QUALITY,
  TIER_RANK,
  TaskType,
  getModelById,
} from "./models";

export interface WorkloadLineInput {
  id: string;
  label: string;
  currentModelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0..1 fraction of avgInputTokens that is a repeated system prompt / context prefix */
  repeatedPrefixShare: number;
  /** 0..1 fraction of requests that can wait up to 24 hours */
  batchEligibleShare: number;
  /** Optional metadata from Plain-English intake showing which fields were inferred */
  inferredFields?: string[];
}

export interface ModelOptionComparison {
  model: ModelSpec;
  monthlyCostBeforeCommitted: number;
  monthlyCostWithCommitted: number;
  qualityTier: string;
  tradeoffNote: string;
  isRecommended: boolean;
}

export interface LineCostResult {
  line: WorkloadLineInput;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  baselineMonthlyCost: number;
  afterDowngradeCost: number;
  afterCachingCost: number;
  afterBatchCost: number;
  afterRoutingCost: number;
  optimizedMonthlyCost: number;
  /** Individual non-overlapping lever savings in sequential order */
  leverSavings: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    committedCapacity: number;
  };
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercent: number;
  /** True when caching was requested but prefix tokens < provider minimum */
  cachingSkippedReason: string | null;
  routingAssumedSplit: number;
  routingModel: ModelSpec | null;
  routingReason: string;
  oneSentenceReason: string;
  topOptions: ModelOptionComparison[];
}

export interface AuditCostSummary {
  lines: LineCostResult[];
  totals: {
    baselineMonthlyCost: number;
    optimizedMonthlyCost: number;
    totalMonthlySavings: number;
    totalAnnualSavings: number;
    savingsPercent: number;
    leverBreakdown: {
      downgrade: number;
      caching: number;
      batch: number;
      routing: number;
      committedCapacity: number;
    };
  };
  /** High-savings (> $1,000/mo) triggers prominent Meterline call offer */
  tierBanner: "high_savings" | "moderate_savings" | "low_savings";
  leverOrderExplanation: string[];
}

/** Assumed share of easy requests eligible for routing to a smaller model by task type */
export const ROUTING_SPLIT_BY_TASK: Record<
  TaskType,
  { split: number; rationale: string }
> = {
  chat: {
    split: 0.35,
    rationale:
      "35% of production chat turns are greetings, intent triage, or FAQ lookups safely handled by a lightweight model.",
  },
  classification_extraction: {
    split: 0.4,
    rationale:
      "40% of classification items are unambiguous high-confidence matches that do not need frontier reasoning.",
  },
  rag_qa: {
    split: 0.3,
    rationale:
      "30% of RAG queries are single-hop factual lookups directly answered from retrieved chunks.",
  },
  agentic_multistep: {
    split: 0.25,
    rationale:
      "25% of agent steps are schema formatting, state checks, or deterministic tool-call parsing.",
  },
  code_generation: {
    split: 0.2,
    rationale:
      "20% of coding requests are boilerplate, docstrings, or syntax fixes safe to route to a fast model.",
  },
  summarisation: {
    split: 0.15,
    rationale:
      "15% of summarisation jobs are short-context digests that do not require high-capacity synthesis.",
  },
};

export const METERLINE_COMMITTED_DISCOUNT = 0.2;
const CACHE_HIT_RATE = 0.95; // 95% cache reads, 5% cache write refreshes
const CACHE_WRITE_RATE = 0.05;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

/**
 * Standard uncached token cost on a given model.
 */
export function computeUncachedCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const inputM = (nonNegative(requestsPerMonth) * nonNegative(avgInputTokens)) / 1_000_000;
  const outputM = (nonNegative(requestsPerMonth) * nonNegative(avgOutputTokens)) / 1_000_000;
  return inputM * model.inputPer1M + outputM * model.outputPer1M;
}

/**
 * Computes post-caching and post-batch cost for a specific candidate model
 * so model ranking and routing comparisons remain apples-to-apples without double-counting.
 */
function computePostCacheAndBatchCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
  batchEligibleShare: number
): {
  uncachedCost: number;
  afterCacheCost: number;
  cachingSavings: number;
  afterBatchCost: number;
  batchSavings: number;
  cachingSkippedReason: string | null;
} {
  const reqs = nonNegative(requestsPerMonth);
  const inTok = nonNegative(avgInputTokens);
  const outTok = nonNegative(avgOutputTokens);
  const prefixShare = clamp01(repeatedPrefixShare);
  const batchShare = clamp01(batchEligibleShare);

  const uncachedCost = computeUncachedCost(model, reqs, inTok, outTok);

  let cachingSavings = 0;
  let cachingSkippedReason: string | null = null;
  const prefixTokensPerReq = inTok * prefixShare;

  if (prefixShare > 0) {
    if (!model.supportsPromptCaching) {
      cachingSkippedReason = `${model.name} serverless endpoint does not offer prefix cache discounts.`;
    } else if (prefixTokensPerReq < model.minCacheTokens) {
      cachingSkippedReason = `Repeated prefix (${Math.round(prefixTokensPerReq)} tokens) is below ${model.name}'s ${model.minCacheTokens}-token cache minimum.`;
    } else {
      const prefixM = (reqs * prefixTokensPerReq) / 1_000_000;
      const uncachedPrefixCost = prefixM * model.inputPer1M;
      const cachedPrefixCost =
        prefixM *
        (CACHE_HIT_RATE * model.cacheReadPer1M +
          CACHE_WRITE_RATE * model.cacheWritePer1M);
      cachingSavings = Math.max(0, uncachedPrefixCost - cachedPrefixCost);
    }
  }

  const afterCacheCost = Math.max(0, uncachedCost - cachingSavings);
  const batchSavings = afterCacheCost * batchShare * model.batchDiscount;
  const afterBatchCost = Math.max(0, afterCacheCost - batchSavings);

  return {
    uncachedCost,
    afterCacheCost,
    cachingSavings,
    afterBatchCost,
    batchSavings,
    cachingSkippedReason,
  };
}

function selectEligibleModels(line: WorkloadLineInput): ModelSpec[] {
  const requiredRank = TIER_RANK[REQUIRED_TIER_BY_QUALITY[line.qualityRequirement]];
  const totalTokens = nonNegative(line.avgInputTokens) + nonNegative(line.avgOutputTokens);

  const matching = MODEL_CATALOG.filter(
    (m) =>
      TIER_RANK[m.taskTiers[line.taskType]] >= requiredRank &&
      m.contextWindow >= totalTokens
  );

  if (matching.length > 0) return matching;

  // Fallback if context exceeds smaller models: pick models that fit context window
  const contextFitting = MODEL_CATALOG.filter((m) => m.contextWindow >= totalTokens);
  return contextFitting.length > 0 ? contextFitting : MODEL_CATALOG;
}

function buildTradeoffNote(
  candidate: ModelSpec,
  currentModel: ModelSpec,
  taskType: TaskType
): string {
  const tier = candidate.taskTiers[taskType];
  const tierLabel = tier.charAt(0).toUpperCase() + tier.slice(1);
  if (candidate.id === currentModel.id) {
    return "Your current baseline model; zero migration effort.";
  }
  if (TIER_RANK[tier] >= TIER_RANK[currentModel.taskTiers[taskType]]) {
    return `${tierLabel} tier for this task with lower token cost. ${candidate.strengthNote}`;
  }
  return `Steps down to ${tier} tier on this task for aggressive savings. ${candidate.strengthNote}`;
}

/**
 * Deterministic cost optimization engine for a single workload line.
 * Applies levers strictly in order to guarantee zero double-counting:
 * 1) Model downgrade -> 2) Prompt caching on recommended model ->
 * 3) Batch pricing on cached cost -> 4) Easy-turn routing -> 5) Meterline 20% committed discount.
 */
export function calculateLineOptimization(rawLine: WorkloadLineInput): LineCostResult {
  const currentModel = getModelById(rawLine.currentModelId) ?? MODEL_CATALOG[0]!;
  const line: WorkloadLineInput = {
    ...rawLine,
    requestsPerMonth: nonNegative(rawLine.requestsPerMonth),
    avgInputTokens: nonNegative(rawLine.avgInputTokens),
    avgOutputTokens: nonNegative(rawLine.avgOutputTokens),
    repeatedPrefixShare: clamp01(rawLine.repeatedPrefixShare),
    batchEligibleShare: clamp01(rawLine.batchEligibleShare),
  };

  const baselineMonthlyCost = computeUncachedCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // 1. Model downgrade: rank eligible models by effective (post-cache, post-batch) cost
  // so caching-capable models beat non-caching models when prefix sharing is high.
  const eligible = selectEligibleModels(line);
  const sortedByEffective = [...eligible].sort((a, b) => {
    const costA = computePostCacheAndBatchCost(
      a,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.repeatedPrefixShare,
      line.batchEligibleShare
    ).afterBatchCost;
    const costB = computePostCacheAndBatchCost(
      b,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.repeatedPrefixShare,
      line.batchEligibleShare
    ).afterBatchCost;
    return costA - costB;
  });

  const currentEffectiveCost = computePostCacheAndBatchCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare,
    line.batchEligibleShare
  ).afterBatchCost;

  const cheapestEligible = sortedByEffective[0] ?? currentModel;
  const cheapestEffectiveCost = computePostCacheAndBatchCost(
    cheapestEligible,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare,
    line.batchEligibleShare
  ).afterBatchCost;

  const shouldDowngrade =
    cheapestEligible.id !== currentModel.id &&
    cheapestEffectiveCost < currentEffectiveCost;
  const recommendedModel = shouldDowngrade ? cheapestEligible : currentModel;

  const recommendedUncachedCost = computeUncachedCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Keep downgrade savings non-negative; if switching to a slightly higher list-price model
  // strictly to unlock prompt caching, attribute the net gain to caching cleanly.
  const afterDowngradeCost = Math.min(baselineMonthlyCost, recommendedUncachedCost);
  const downgradeSavings = Math.max(0, baselineMonthlyCost - afterDowngradeCost);

  // 2 & 3. Prompt caching + Batch pricing computed ONLY on recommendedModel (never on replaced model)
  const recBreakdown = computePostCacheAndBatchCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare,
    line.batchEligibleShare
  );
  const afterCachingCost = Math.min(afterDowngradeCost, recBreakdown.afterCacheCost);
  const cachingSavings = Math.max(0, afterDowngradeCost - afterCachingCost);
  const afterBatchCost = Math.min(afterCachingCost, recBreakdown.afterBatchCost);
  const batchSavings = Math.max(0, afterCachingCost - afterBatchCost);
  const cachingSkippedReason = recBreakdown.cachingSkippedReason;

  // 4. Routing: offload easy share to cheapest context-fitting model when recommendedModel isn't already small
  const routingSpec = ROUTING_SPLIT_BY_TASK[line.taskType];
  let routingModel: ModelSpec | null = null;
  let routingSavings = 0;
  let routingAssumedSplit = 0;
  let routingReason =
    "Workload is already routed to a lightweight tier; no secondary routing split applied.";

  const recommendedTier = recommendedModel.taskTiers[line.taskType];
  if (recommendedTier !== "small" && line.qualityRequirement !== "cheapest_that_works") {
    const totalTokens = line.avgInputTokens + line.avgOutputTokens;
    const smallCandidates = MODEL_CATALOG.filter(
      (m) => m.contextWindow >= totalTokens && m.id !== recommendedModel.id
    ).sort((a, b) => {
      const aCost = computePostCacheAndBatchCost(
        a,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        line.repeatedPrefixShare,
        line.batchEligibleShare
      ).afterBatchCost;
      const bCost = computePostCacheAndBatchCost(
        b,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        line.repeatedPrefixShare,
        line.batchEligibleShare
      ).afterBatchCost;
      return aCost - bCost;
    });

    const bestRouterTarget = smallCandidates[0];
    if (bestRouterTarget) {
      const targetAfterBatchCost = computePostCacheAndBatchCost(
        bestRouterTarget,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        line.repeatedPrefixShare,
        line.batchEligibleShare
      ).afterBatchCost;

      if (targetAfterBatchCost < afterBatchCost) {
        routingModel = bestRouterTarget;
        routingAssumedSplit = routingSpec.split;
        routingSavings = (afterBatchCost - targetAfterBatchCost) * routingAssumedSplit;
        routingReason = `${routingSpec.rationale} Offloading ${Math.round(
          routingAssumedSplit * 100
        )}% to ${bestRouterTarget.name} cuts blended spend while preserving ${recommendedModel.name} for hard turns.`;
      }
    }
  }

  const afterRoutingCost = Math.max(0, afterBatchCost - routingSavings);

  // 5. Meterline Committed Capacity: flat 20% discount off remaining spend
  const committedCapacitySavings = afterRoutingCost * METERLINE_COMMITTED_DISCOUNT;
  const optimizedMonthlyCost = Math.max(0, afterRoutingCost - committedCapacitySavings);

  const totalMonthlySavings = Math.max(0, baselineMonthlyCost - optimizedMonthlyCost);
  const totalAnnualSavings = totalMonthlySavings * 12;
  const savingsPercent =
    baselineMonthlyCost > 0 ? (totalMonthlySavings / baselineMonthlyCost) * 100 : 0;

  // Build Top 3 Model Options ranked by post-cache/post-batch list cost
  const optionPool = new Map<string, ModelSpec>();
  for (const m of eligible) optionPool.set(m.id, m);
  optionPool.set(recommendedModel.id, recommendedModel);
  optionPool.set(currentModel.id, currentModel);

  const rankedOptions: ModelOptionComparison[] = Array.from(optionPool.values())
    .map((m) => {
      const effectiveCost = computePostCacheAndBatchCost(
        m,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        line.repeatedPrefixShare,
        line.batchEligibleShare
      ).afterBatchCost;
      return {
        model: m,
        monthlyCostBeforeCommitted: effectiveCost,
        monthlyCostWithCommitted: effectiveCost * (1 - METERLINE_COMMITTED_DISCOUNT),
        qualityTier: m.taskTiers[line.taskType],
        tradeoffNote: buildTradeoffNote(m, currentModel, line.taskType),
        isRecommended: m.id === recommendedModel.id,
      };
    })
    .sort((a, b) => a.monthlyCostBeforeCommitted - b.monthlyCostBeforeCommitted)
    .slice(0, 3);

  // Ensure recommended model is visible if outside top 3 due to tie/edge case
  if (!rankedOptions.some((o) => o.isRecommended)) {
    const recCost = computePostCacheAndBatchCost(
      recommendedModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.repeatedPrefixShare,
      line.batchEligibleShare
    ).afterBatchCost;
    rankedOptions[2] = {
      model: recommendedModel,
      monthlyCostBeforeCommitted: recCost,
      monthlyCostWithCommitted: recCost * (1 - METERLINE_COMMITTED_DISCOUNT),
      qualityTier: recommendedModel.taskTiers[line.taskType],
      tradeoffNote: buildTradeoffNote(recommendedModel, currentModel, line.taskType),
      isRecommended: true,
    };
  }

  let oneSentenceReason: string;
  if (downgradeSavings > 0) {
    oneSentenceReason = `Switch from ${currentModel.name} to ${recommendedModel.name} (meets "${line.qualityRequirement.replaceAll("_", " ")}" for ${line.taskType.replaceAll("_", " ")}) and stack caching/batch/routing levers.`;
  } else if (cachingSavings + batchSavings + routingSavings > 0) {
    oneSentenceReason = `Keep ${recommendedModel.name}, and capture savings via ${[
      cachingSavings > 0 ? "prompt caching" : null,
      batchSavings > 0 ? "batch pricing" : null,
      routingSavings > 0 ? "easy-turn routing" : null,
    ]
      .filter(Boolean)
      .join(", ")} plus Meterline committed capacity.`;
  } else {
    oneSentenceReason = `${recommendedModel.name} is already cost-optimal for this workload; only Meterline committed capacity lowers list spend further.`;
  }

  return {
    line,
    currentModel,
    recommendedModel,
    baselineMonthlyCost,
    afterDowngradeCost,
    afterCachingCost,
    afterBatchCost,
    afterRoutingCost,
    optimizedMonthlyCost,
    leverSavings: {
      downgrade: downgradeSavings,
      caching: cachingSavings,
      batch: batchSavings,
      routing: routingSavings,
      committedCapacity: committedCapacitySavings,
    },
    totalMonthlySavings,
    totalAnnualSavings,
    savingsPercent,
    cachingSkippedReason,
    routingAssumedSplit,
    routingModel,
    routingReason,
    oneSentenceReason,
    topOptions: rankedOptions,
  };
}

/**
 * Aggregates deterministic savings across all workload lines.
 */
export function calculateAudit(lines: WorkloadLineInput[]): AuditCostSummary {
  const results = lines.map(calculateLineOptimization);

  const baselineMonthlyCost = results.reduce(
    (sum, r) => sum + r.baselineMonthlyCost,
    0
  );
  const optimizedMonthlyCost = results.reduce(
    (sum, r) => sum + r.optimizedMonthlyCost,
    0
  );
  const downgrade = results.reduce((sum, r) => sum + r.leverSavings.downgrade, 0);
  const caching = results.reduce((sum, r) => sum + r.leverSavings.caching, 0);
  const batch = results.reduce((sum, r) => sum + r.leverSavings.batch, 0);
  const routing = results.reduce((sum, r) => sum + r.leverSavings.routing, 0);
  const committedCapacity = results.reduce(
    (sum, r) => sum + r.leverSavings.committedCapacity,
    0
  );

  const totalMonthlySavings = Math.max(0, baselineMonthlyCost - optimizedMonthlyCost);
  const totalAnnualSavings = totalMonthlySavings * 12;
  const savingsPercent =
    baselineMonthlyCost > 0 ? (totalMonthlySavings / baselineMonthlyCost) * 100 : 0;

  let tierBanner: AuditCostSummary["tierBanner"] = "moderate_savings";
  if (totalMonthlySavings >= 1000) {
    tierBanner = "high_savings";
  } else if (totalMonthlySavings < 50) {
    tierBanner = "low_savings";
  }

  return {
    lines: results,
    totals: {
      baselineMonthlyCost,
      optimizedMonthlyCost,
      totalMonthlySavings,
      totalAnnualSavings,
      savingsPercent,
      leverBreakdown: {
        downgrade,
        caching,
        batch,
        routing,
        committedCapacity,
      },
    },
    tierBanner,
    leverOrderExplanation: [
      "1. Model Downgrade: Select the cheapest model that meets your task quality requirement first.",
      "2. Prompt Caching: Apply cache write/read pricing on the recommended model (never on the replaced model) if prefix >= minimum threshold.",
      "3. Batch Pricing: Apply 50% async discount on the post-cache rate for traffic that can wait 24h.",
      "4. Intelligent Routing: Offload easy-turn share to a lightweight model on the remaining post-batch spend.",
      "5. Meterline Committed Capacity: Apply a flat 20% committed-use discount to the final remaining spend.",
    ],
  };
}
