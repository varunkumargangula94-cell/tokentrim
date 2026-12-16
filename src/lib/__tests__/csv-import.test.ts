import { describe, expect, it } from "vitest";
import { SAMPLE_USAGE_CSV, parseUsageCsv } from "../csv-import";

describe("OpenAI & Anthropic Usage CSV Import", () => {
  it("parses multi-model OpenAI/Anthropic style usage CSV and calculates per-request averages", () => {
    const res = parseUsageCsv(SAMPLE_USAGE_CSV);
    expect(res.rowsParsed).toBe(2);
    expect(res.workloads).toHaveLength(2);

    const first = res.workloads[0]!;
    expect(first.currentModelId).toBe("gpt-6.3-astra");
    expect(first.requestsPerMonth).toBe(45_000);
    expect(first.avgInputTokens).toBe(2600);
    expect(first.avgOutputTokens).toBe(380);
    expect(first.repeatedPrefixShare).toBeCloseTo(0.6, 2);

    const second = res.workloads[1]!;
    expect(second.currentModelId).toBe("claude-opus-5-5");
    expect(second.avgOutputTokens).toBe(50);
    expect(second.taskType).toBe("classification_extraction");
  });

  it("aggregates multiple daily rows for the same model and warns on unknown model names", () => {
    const csv = [
      "model,requests,input_tokens,output_tokens",
      "gpt-4o,1000,1500000,300000",
      "gpt-4o,2000,3000000,600000",
      "custom-mystery-llm,500,500000,100000",
    ].join("\n");

    const res = parseUsageCsv(csv);
    expect(res.workloads).toHaveLength(2);
    expect(res.workloads[0]?.currentModelId).toBe("gpt-6.2-sol");
    expect(res.workloads[0]?.requestsPerMonth).toBe(3000);
    expect(res.workloads[0]?.avgInputTokens).toBe(1500);
    expect(res.warnings.length).toBe(1);
  });

  it("throws a clear error when CSV has no valid rows", () => {
    expect(() => parseUsageCsv("just a single header")).toThrow();
  });
});
