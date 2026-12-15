import { describe, expect, it } from "vitest";
import { calculateAudit, WorkloadLineInput } from "../cost-engine";
import { StoredAuditReport, toPublicReport } from "../db";

describe("Public Report PII Stripping", () => {
  it("strips email, companyName, role, and monthlySpendBand from public report projections", () => {
    const workloads: WorkloadLineInput[] = [
      {
        id: "w1",
        label: "Support Bot",
        currentModelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2500,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 0,
      },
    ];

    const stored: StoredAuditReport = {
      id: "abc123xyz",
      createdAt: "2026-12-15T18:00:00.000Z",
      email: "founder@secretstartup.io",
      companyName: "Secret Startup Inc.",
      role: "CTO",
      monthlySpendBand: "$5k-$20k/mo",
      alertOnly: false,
      workloads,
      summary: calculateAudit(workloads),
    };

    const pub = toPublicReport(stored);
    const serialized = JSON.stringify(pub);

    expect(pub.id).toBe("abc123xyz");
    expect(pub.workloads).toHaveLength(1);
    expect(serialized).not.toContain("founder@secretstartup.io");
    expect(serialized).not.toContain("Secret Startup Inc.");
    expect(serialized).not.toContain("monthlySpendBand");
    expect("email" in pub).toBe(false);
    expect("companyName" in pub).toBe(false);
  });
});
