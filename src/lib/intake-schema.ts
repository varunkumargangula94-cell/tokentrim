import { z } from "zod";
import { MODEL_CATALOG, QualityRequirement, TaskType } from "./models";

export const MAX_INTAKE_DESCRIPTION_LENGTH = 2000;
export const MIN_INTAKE_DESCRIPTION_LENGTH = 10;

const VALID_MODEL_IDS = MODEL_CATALOG.map((m) => m.id) as [string, ...string[]];

export const TASK_TYPE_VALUES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const satisfies readonly TaskType[];

export const QUALITY_REQUIREMENT_VALUES = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const satisfies readonly QualityRequirement[];

export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  currentModelId: z.enum(VALID_MODEL_IDS),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(10).max(1_000_000),
  avgOutputTokens: z.number().finite().min(5).max(200_000),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENT_VALUES),
  repeatedPrefixShare: z.number().finite().min(0).max(0.95),
  batchEligibleShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string().trim().min(1).max(40)).max(12),
});

export const IntakeResponseSchema = z.object({
  workloads: z.array(ExtractedWorkloadLineSchema).min(1).max(8),
  summaryNote: z.string().trim().min(1).max(400),
});

export type ExtractedWorkloadLine = z.infer<typeof ExtractedWorkloadLineSchema>;
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(
      MIN_INTAKE_DESCRIPTION_LENGTH,
      `Please enter at least ${MIN_INTAKE_DESCRIPTION_LENGTH} characters describing your workload.`
    )
    .max(
      MAX_INTAKE_DESCRIPTION_LENGTH,
      `Description must be ${MAX_INTAKE_DESCRIPTION_LENGTH} characters or fewer.`
    ),
});

/**
 * Legacy or informal model name aliases that users (or LLMs) sometimes emit,
 * mapped deterministically to current catalog IDs before strict Zod validation.
 */
const MODEL_ALIAS_MAP: Record<string, string> = {
  "gpt-4": "gpt-6.2-sol",
  "gpt-4-class": "gpt-6.2-sol",
  "gpt-4o": "gpt-6.2-sol",
  "gpt-4-turbo": "gpt-6.3-astra",
  "gpt-4o-mini": "gpt-6-luna",
  "gpt-5": "gpt-6.3-astra",
  "claude-3.5-sonnet": "claude-sonnet-5-5",
  "claude-3-5-sonnet": "claude-sonnet-5-5",
  "claude-3-opus": "claude-opus-5-5",
  "claude-3.5-haiku": "claude-haiku-5-5",
  "gemini-pro": "gemini-4-carbon",
  "gemini-flash": "gemini-3.8-flash",
  "gemini-flash-lite": "gemini-2.5-flash-lite",
  "deepseek-chat": "deepseek-flash",
  "deepseek-r1": "deepseek-v4-pro",
  "llama-3": "llama-4-scout",
  "llama-4": "llama-4-maverick",
};

/**
 * Normalizes and validates raw JSON returned by the intake LLM.
 * Throws a ZodError or Error if the payload cannot satisfy IntakeResponseSchema.
 */
export function parseAndValidateIntakeJson(rawText: string): IntakeResponse {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  const parsed: unknown = JSON.parse(cleaned);

  if (
    parsed &&
    typeof parsed === "object" &&
    "workloads" in parsed &&
    Array.isArray((parsed as { workloads: unknown[] }).workloads)
  ) {
    for (const item of (parsed as { workloads: Record<string, unknown>[] }).workloads) {
      if (item && typeof item.currentModelId === "string") {
        const lower = item.currentModelId.trim().toLowerCase();
        if (MODEL_ALIAS_MAP[lower]) {
          item.currentModelId = MODEL_ALIAS_MAP[lower];
        } else {
          item.currentModelId = lower;
        }
      }
      // Coerce numeric strings if an LLM emits "40000" instead of 40000
      for (const numKey of [
        "requestsPerMonth",
        "avgInputTokens",
        "avgOutputTokens",
        "repeatedPrefixShare",
        "batchEligibleShare",
      ]) {
        if (typeof item[numKey] === "string") {
          const n = Number(item[numKey]);
          if (Number.isFinite(n)) item[numKey] = n;
        }
      }
      if (!Array.isArray(item.inferredFields)) {
        item.inferredFields = [];
      }
    }
  }

  return IntakeResponseSchema.parse(parsed);
}

export function buildIntakeSystemPrompt(): string {
  const modelMenu = MODEL_CATALOG.map(
    (m) => `- "${m.id}" (${m.providerLabel} — ${m.name}, ${m.scale})`
  ).join("\n");

  return `You are a structured LLM workload parser for TokenTrim.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into strict JSON matching the schema below. Do NOT compute prices or recommend models.

Available currentModelId values (choose ONLY from this exact list; map legacy references like "GPT-4-class" to "gpt-6.2-sol" or "gpt-6.3-astra", "Claude Sonnet" to "claude-sonnet-5-5", "Gemini Flash" to "gemini-3.8-flash"):
${modelMenu}

Task types (exact strings):
- "chat"
- "classification_extraction"
- "summarisation"
- "code_generation"
- "rag_qa"
- "agentic_multistep"

Quality requirements (exact strings):
- "must_stay_frontier" (user explicitly requires highest intelligence / zero quality drop)
- "good_enough" (default when not specified for chat/coding/RAG/summarisation)
- "cheapest_that_works" (default for bulk tagging, classification, extraction, or nightly batch jobs unless user demands frontier)

Estimation rules when values are omitted:
- Support chat/assistant: avgInputTokens ~ 1800 (if "long system prompt" mentioned -> 2800 and repeatedPrefixShare ~ 0.65), avgOutputTokens ~ 350.
- Classification / ticket tagging: avgInputTokens ~ 600, avgOutputTokens ~ 40, repeatedPrefixShare ~ 0.35.
- Nightly / async / batch jobs: batchEligibleShare ~ 1.0; real-time chat: batchEligibleShare ~ 0.0.
- ALWAYS list every field name whose value you estimated or defaulted (not explicitly stated by the user) inside "inferredFields".

Return valid JSON ONLY (no markdown fences, no commentary) with shape:
{
  "workloads": [
    {
      "label": string,
      "currentModelId": string,
      "requestsPerMonth": number,
      "avgInputTokens": number,
      "avgOutputTokens": number,
      "taskType": string,
      "qualityRequirement": string,
      "repeatedPrefixShare": number,
      "batchEligibleShare": number,
      "inferredFields": string[]
    }
  ],
  "summaryNote": string
}`;
}
