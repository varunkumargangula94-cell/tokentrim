export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multistep";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export type QualityTier = "frontier" | "mid" | "small";

export type ModelScale = "flagship" | "mid-tier" | "smallest";

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  scale: ModelScale;
  contextWindow: number;
  /** USD per 1M standard input tokens */
  inputPer1M: number;
  /** USD per 1M standard output tokens */
  outputPer1M: number;
  supportsPromptCaching: boolean;
  /** Minimum repeated prefix tokens required by provider to trigger caching */
  minCacheTokens: number;
  /** USD per 1M cached prefix read tokens */
  cacheReadPer1M: number;
  /** USD per 1M cache write tokens (or standard input if implicit/no surcharge) */
  cacheWritePer1M: number;
  /** Fractional discount (e.g. 0.5 for 50% off) for 24h async/batch processing */
  batchDiscount: number;
  /** Official pricing page reference */
  pricingUrl: string;
  /** Task-specific quality tier placement */
  taskTiers: Record<TaskType, QualityTier>;
  /** Short one-line architectural strength note */
  strengthNote: string;
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral AI",
  deepseek: "DeepSeek",
  together: "Together AI (Open-Weight)",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const TIER_RANK: Record<QualityTier, number> = {
  small: 1,
  mid: 2,
  frontier: 3,
};

export const REQUIRED_TIER_BY_QUALITY: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: "frontier",
  good_enough: "mid",
  cheapest_that_works: "small",
};

export const MODEL_CATALOG: ModelSpec[] = [
  // ==================== OpenAI ====================
  {
    id: "gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    provider: "openai",
    providerLabel: "OpenAI",
    scale: "flagship",
    contextWindow: 400_000,
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.4,
    cacheWritePer1M: 10.0,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.openai.com/docs/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    strengthNote: "Apex reasoning and agentic benchmark leader, highest token cost.",
  },
  {
    id: "gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: "openai",
    providerLabel: "OpenAI",
    scale: "mid-tier",
    contextWindow: 272_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.1,
    cacheWritePer1M: 2.5,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.openai.com/docs/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multistep: "mid",
    },
    strengthNote: "Balanced OpenAI workhorse at 4x lower cost than Astra.",
  },
  {
    id: "gpt-6.1-terra",
    name: "GPT-6.1 Terra",
    provider: "openai",
    providerLabel: "OpenAI",
    scale: "mid-tier",
    contextWindow: 200_000,
    inputPer1M: 1.0,
    outputPer1M: 5.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.05,
    cacheWritePer1M: 1.25,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.openai.com/docs/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multistep: "small",
    },
    strengthNote: "Cost-efficient mid-tier OpenAI model for standard chat and RAG.",
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    providerLabel: "OpenAI",
    scale: "smallest",
    contextWindow: 128_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.01,
    cacheWritePer1M: 0.125,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.openai.com/docs/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "frontier",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Ultra-fast OpenAI micro model with reliable structured JSON outputs.",
  },

  // ==================== Anthropic ====================
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    scale: "flagship",
    contextWindow: 200_000,
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.2,
    cacheWritePer1M: 5.0,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    strengthNote: "Top-tier nuanced writing, long-context coherence, and agentic coding.",
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    scale: "mid-tier",
    contextWindow: 200_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.1,
    cacheWritePer1M: 2.5,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    strengthNote: "Near-Opus tool-use and coding accuracy at half the token price.",
  },
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    scale: "smallest",
    contextWindow: 100_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.01,
    cacheWritePer1M: 0.125,
    batchDiscount: 0.5,
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "mid",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Fast Anthropic tier suited to classification, routing, and concise replies.",
  },

  // ==================== Google Gemini ====================
  {
    id: "gemini-4-carbon",
    name: "Gemini 4 Carbon",
    provider: "google",
    providerLabel: "Google (Gemini)",
    scale: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.2,
    cacheWritePer1M: 4.0,
    batchDiscount: 0.5,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    strengthNote: "Google flagship with 1M context window and strong multimodal reasoning.",
  },
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    provider: "google",
    providerLabel: "Google (Gemini)",
    scale: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.075,
    cacheWritePer1M: 1.5,
    batchDiscount: 0.5,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "mid",
      rag_qa: "frontier",
      agentic_multistep: "mid",
    },
    strengthNote: "High-throughput 1M-context mid-tier; frontier parity for RAG and summaries.",
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    provider: "google",
    providerLabel: "Google (Gemini)",
    scale: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.075,
    cacheWritePer1M: 0.75,
    batchDiscount: 0.5,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multistep: "mid",
    },
    strengthNote: "Low-latency Flash workhorse (intro pricing valid through Dec 31, 2026).",
  },
  {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash-Lite",
    provider: "google",
    providerLabel: "Google (Gemini)",
    scale: "smallest",
    contextWindow: 1_000_000,
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.01,
    cacheWritePer1M: 0.1,
    batchDiscount: 0.5,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Cheapest Google model ($0.40/1M out) for bulk tagging and extraction.",
  },

  // ==================== Mistral AI ====================
  {
    id: "mistral-large-4",
    name: "Mistral Large 4",
    provider: "mistral",
    providerLabel: "Mistral AI",
    scale: "flagship",
    contextWindow: 256_000,
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    supportsPromptCaching: true,
    minCacheTokens: 1024,
    cacheReadPer1M: 0.07,
    cacheWritePer1M: 0.7,
    batchDiscount: 0.5,
    pricingUrl: "https://mistral.ai/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "mid",
      rag_qa: "frontier",
      agentic_multistep: "mid",
    },
    strengthNote: "Aggressively priced European flagship; great for RAG & summarisation.",
  },
  {
    id: "mistral-small-4",
    name: "Mistral Small 4",
    provider: "mistral",
    providerLabel: "Mistral AI",
    scale: "mid-tier",
    contextWindow: 128_000,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    supportsPromptCaching: false,
    minCacheTokens: 0,
    cacheReadPer1M: 0.15,
    cacheWritePer1M: 0.15,
    batchDiscount: 0.5,
    pricingUrl: "https://mistral.ai/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Lightweight Mistral tier with 50% La Plateforme batch discount.",
  },
  {
    id: "ministral-3-3b",
    name: "Ministral 3 (3B)",
    provider: "mistral",
    providerLabel: "Mistral AI",
    scale: "smallest",
    contextWindow: 64_000,
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    supportsPromptCaching: false,
    minCacheTokens: 0,
    cacheReadPer1M: 0.1,
    cacheWritePer1M: 0.1,
    batchDiscount: 0.5,
    pricingUrl: "https://mistral.ai/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Ultra-low output cost ($0.10/1M) for high-volume edge classification.",
  },

  // ==================== DeepSeek ====================
  {
    id: "deepseek-v4-pro",
    name: "DeepSeek V4 Pro",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    scale: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    supportsPromptCaching: true,
    minCacheTokens: 512,
    cacheReadPer1M: 0.044,
    cacheWritePer1M: 1.32,
    batchDiscount: 0.5,
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "mid",
    },
    strengthNote: "Near-frontier coding & reasoning at ~6x lower cost than proprietary apex.",
  },
  {
    id: "deepseek-flash",
    name: "DeepSeek V4.1 Flash",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    scale: "smallest",
    contextWindow: 1_000_000,
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    supportsPromptCaching: true,
    minCacheTokens: 512,
    cacheReadPer1M: 0.006,
    cacheWritePer1M: 0.3,
    batchDiscount: 0.5,
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multistep: "small",
    },
    strengthNote: "Exceptional price-performance; $0.006/1M cache reads with 1M context.",
  },

  // ==================== Together AI (Hosted Open-Weight) ====================
  {
    id: "llama-4-maverick",
    name: "Llama 4 Maverick (17B 128E)",
    provider: "together",
    providerLabel: "Together AI (Open-Weight)",
    scale: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 0.27,
    outputPer1M: 0.85,
    supportsPromptCaching: false,
    minCacheTokens: 0,
    cacheReadPer1M: 0.27,
    cacheWritePer1M: 0.27,
    batchDiscount: 0.5,
    pricingUrl: "https://www.together.ai/pricing",
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multistep: "mid",
    },
    strengthNote: "Hosted open-weight MoE flagship with 1M context and zero lock-in.",
  },
  {
    id: "llama-4-scout",
    name: "Llama 4 Scout (17B 16E)",
    provider: "together",
    providerLabel: "Together AI (Open-Weight)",
    scale: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 0.18,
    outputPer1M: 0.59,
    supportsPromptCaching: false,
    minCacheTokens: 0,
    cacheReadPer1M: 0.18,
    cacheWritePer1M: 0.18,
    batchDiscount: 0.5,
    pricingUrl: "https://www.together.ai/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "mid",
      code_generation: "small",
      rag_qa: "mid",
      agentic_multistep: "small",
    },
    strengthNote: "Long-context open-weight workhorse ideal for batch RAG and summaries.",
  },
  {
    id: "llama-3.2-3b-instruct",
    name: "Llama 3.2 3B Instruct",
    provider: "together",
    providerLabel: "Together AI (Open-Weight)",
    scale: "smallest",
    contextWindow: 128_000,
    inputPer1M: 0.06,
    outputPer1M: 0.06,
    supportsPromptCaching: false,
    minCacheTokens: 0,
    cacheReadPer1M: 0.06,
    cacheWritePer1M: 0.06,
    batchDiscount: 0.5,
    pricingUrl: "https://www.together.ai/pricing",
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multistep: "small",
    },
    strengthNote: "Lowest raw per-token cost ($0.06/1M in & out) for trivial tagging.",
  },
];

export function getModelById(id: string): ModelSpec | undefined {
  return MODEL_CATALOG.find((m) => m.id === id);
}

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODEL_CATALOG.filter((m) => m.provider === provider);
}
