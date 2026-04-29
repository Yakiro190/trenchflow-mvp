import { buildDemoTokenAnalysis, buildCautionSummary } from "@trenchflow/shared";

describe("shared analysis", () => {
  it("is deterministic for same address", async () => {
    const address = "So11111111111111111111111111111111111111112";

    const first = await buildDemoTokenAnalysis(address);
    const second = await buildDemoTokenAnalysis(address);

    expect(first.tokenSymbol).toBe(second.tokenSymbol);
    expect(first.humanFlow.score).toBe(second.humanFlow.score);
    expect(first.devRisk.score).toBe(second.devRisk.score);
    expect(first.metrics.bundleConcentration).toBe(second.metrics.bundleConcentration);
  });

  it("builds caution summary with blockers", () => {
    const summary = buildCautionSummary({
      humanFlow: { score: 12, label: "Very Low", confidence: "low", reasons: [], warnings: [] },
      devRisk: { score: 91, label: "Critical", confidence: "high", reasons: [], warnings: [] },
      impulse: { score: 15, label: "Very Low", confidence: "low", reasons: [], warnings: [] },
      blockers: ["manual block"]
    });

    expect(summary.level).toBe("Extreme");
    expect(summary.blockers.length).toBeGreaterThanOrEqual(2);
  });
});
