import { decodeTransactionInstructions } from "@trenchflow/solana";

describe("transaction safety check", () => {
  it("flags unknown program and route mismatch", () => {
    const report = decodeTransactionInstructions({
      routeHint: "raydium",
      expectedRoute: "jupiter",
      instructions: [
        {
          programId: "Unknown1111111111111111111111111111111111",
          name: "Unknown",
          summary: "unknown",
          explained: false,
          accounts: []
        }
      ],
      slippageBps: 500,
      maxSlippageBps: 200
    });

    expect(report.findings.some((item) => item.type === "unknown_program")).toBe(true);
    expect(report.findings.some((item) => item.type === "route_mismatch")).toBe(true);
    expect(report.findings.some((item) => item.type === "high_slippage")).toBe(true);
  });
});
