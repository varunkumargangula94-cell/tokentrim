import { WorkloadLineInput } from "./cost-engine";
import { MODEL_CATALOG, TaskType } from "./models";

export interface CsvImportResult {
  workloads: WorkloadLineInput[];
  warnings: string[];
  rowsParsed: number;
}

const MODEL_ALIASES: Array<[RegExp, string]> = [
  [/gpt-6\.3|astra|gpt-4-turbo|gpt-5/i, "gpt-6.3-astra"],
  [/gpt-6\.2|sol|gpt-4o(?!-mini)|gpt-4(?!o)/i, "gpt-6.2-sol"],
  [/gpt-6\.1|terra/i, "gpt-6.1-terra"],
  [/gpt-6-luna|luna|gpt-4o-mini|gpt-3\.5/i, "gpt-6-luna"],
  [/opus/i, "claude-opus-5-5"],
  [/sonnet/i, "claude-sonnet-5-5"],
  [/haiku/i, "claude-haiku-5-5"],
  [/carbon|gemini.*pro/i, "gemini-4-carbon"],
  [/hydrogen/i, "gemini-4-hydrogen"],
  [/3\.8.*flash|gemini.*flash(?!-lite)/i, "gemini-3.8-flash"],
  [/flash-lite/i, "gemini-2.5-flash-lite"],
  [/mistral-large/i, "mistral-large-4"],
  [/mistral-small/i, "mistral-small-4"],
  [/ministral/i, "ministral-3-3b"],
  [/deepseek.*pro|deepseek-r1|deepseek-reasoner/i, "deepseek-v4-pro"],
  [/deepseek/i, "deepseek-flash"],
  [/maverick/i, "llama-4-maverick"],
  [/scout/i, "llama-4-scout"],
  [/llama/i, "llama-3.2-3b-instruct"],
];

function mapCsvModelToCatalog(rawModel: string): {
  modelId: string;
  matched: boolean;
} {
  const normalized = rawModel.trim().toLowerCase();
  const exact = MODEL_CATALOG.find((m) => m.id === normalized);
  if (exact) return { modelId: exact.id, matched: true };

  for (const [pattern, targetId] of MODEL_ALIASES) {
    if (pattern.test(normalized)) {
      return { modelId: targetId, matched: true };
    }
  }
  return { modelId: "gpt-6.2-sol", matched: false };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function pickNumber(row: Record<string, string>, keys: string[]): number | null {
  for (const k of keys) {
    const raw = row[k];
    if (raw !== undefined && raw !== "") {
      const cleaned = raw.replace(/[$,\s]/g, "");
      const n = Number(cleaned);
      if (Number.isFinite(n) && n >= 0) return n;
    }
  }
  return null;
}

function inferTaskType(modelRaw: string, avgOut: number): TaskType {
  if (/codestral|code/i.test(modelRaw)) return "code_generation";
  if (avgOut <= 80) return "classification_extraction";
  if (avgOut >= 600) return "code_generation";
  return "chat";
}

/**
 * Parses OpenAI, Anthropic, or generic LLM usage export CSVs into TokenTrim WorkloadLineInputs.
 * Aggregates rows by model and computes averages deterministically.
 */
export function parseUsageCsv(csvText: string): CsvImportResult {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    throw new Error(
      "CSV must include a header row and at least one usage data row."
    );
  }

  const headers = splitCsvLine(rawLines[0]!).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, "_")
  );

  const grouped = new Map<
    string,
    {
      rawModel: string;
      modelId: string;
      requests: number;
      totalInput: number;
      totalOutput: number;
      totalCacheRead: number;
      explicitAvgInput: number | null;
      explicitAvgOutput: number | null;
    }
  >();

  const warnings: string[] = [];
  let rowsParsed = 0;

  for (let i = 1; i < rawLines.length; i++) {
    const cells = splitCsvLine(rawLines[i]!);
    if (cells.length === 0) continue;

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? "";
    });

    const rawModel =
      row.model ||
      row.model_id ||
      row.snapshot_id ||
      row.engine ||
      "";
    if (!rawModel) continue;

    const requests =
      pickNumber(row, [
        "n_requests",
        "num_requests",
        "requests",
        "request_count",
        "requests_per_month",
        "count",
      ]) ?? 1000;

    // OpenAI / Anthropic export totals OR pre-averaged per-request counts
    const totalInput = pickNumber(row, [
      "n_context_tokens_total",
      "input_tokens",
      "prompt_tokens",
      "uncached_input_tokens",
      "total_input_tokens",
    ]);
    const totalOutput = pickNumber(row, [
      "n_generated_tokens_total",
      "output_tokens",
      "completion_tokens",
      "total_output_tokens",
    ]);
    const avgInputDirect = pickNumber(row, ["avg_input_tokens"]);
    const avgOutputDirect = pickNumber(row, ["avg_output_tokens"]);
    const cacheRead =
      pickNumber(row, [
        "cache_read_input_tokens",
        "cached_tokens",
        "n_cached_context_tokens_total",
      ]) ?? 0;

    const { modelId, matched } = mapCsvModelToCatalog(rawModel);
    if (!matched) {
      warnings.push(
        `Unrecognized model "${rawModel}" mapped to default mid-tier (GPT-6.2 Sol); verify before calculating.`
      );
    }

    const rowTotalIn =
      totalInput !== null
        ? totalInput
        : avgInputDirect !== null
        ? avgInputDirect * requests
        : requests * 1200;

    const rowTotalOut =
      totalOutput !== null
        ? totalOutput
        : avgOutputDirect !== null
        ? avgOutputDirect * requests
        : requests * 250;

    const groupKey = matched ? modelId : `unknown:${rawModel.toLowerCase()}`;
    const prev = grouped.get(groupKey);
    if (prev) {
      prev.requests += requests;
      prev.totalInput += rowTotalIn;
      prev.totalOutput += rowTotalOut;
      prev.totalCacheRead += cacheRead;
    } else {
      grouped.set(groupKey, {
        rawModel,
        modelId,
        requests,
        totalInput: rowTotalIn,
        totalOutput: rowTotalOut,
        totalCacheRead: cacheRead,
        explicitAvgInput: avgInputDirect,
        explicitAvgOutput: avgOutputDirect,
      });
    }
    rowsParsed++;
  }

  if (grouped.size === 0) {
    throw new Error(
      "Could not detect model and token columns. Expected columns like model, requests/n_requests, and input_tokens/n_context_tokens_total."
    );
  }

  const workloads: WorkloadLineInput[] = Array.from(grouped.values()).map(
    (g, idx) => {
      const safeReqs = Math.max(1, Math.round(g.requests));
      const avgIn = Math.max(
        10,
        Math.round(g.explicitAvgInput ?? g.totalInput / safeReqs)
      );
      const avgOut = Math.max(
        5,
        Math.round(g.explicitAvgOutput ?? g.totalOutput / safeReqs)
      );
      const prefixShare =
        g.totalCacheRead > 0 && g.totalInput > 0
          ? Math.min(0.9, Math.max(0.1, g.totalCacheRead / g.totalInput))
          : 0.4;

      const taskType = inferTaskType(g.rawModel, avgOut);
      return {
        id: `csv-${Date.now()}-${idx}`,
        label: `CSV Import: ${g.rawModel}`,
        currentModelId: g.modelId,
        requestsPerMonth: safeReqs,
        avgInputTokens: avgIn,
        avgOutputTokens: avgOut,
        taskType,
        qualityRequirement:
          taskType === "classification_extraction"
            ? "cheapest_that_works"
            : "good_enough",
        repeatedPrefixShare: Number(prefixShare.toFixed(2)),
        batchEligibleShare: 0,
      };
    }
  );

  return { workloads, warnings: Array.from(new Set(warnings)), rowsParsed };
}

export const SAMPLE_USAGE_CSV = `model,n_requests,n_context_tokens_total,n_generated_tokens_total,cached_tokens
gpt-6.3-astra,45000,117000000,17100000,70200000
claude-opus-5-5,120000,96000000,6000000,0`;
