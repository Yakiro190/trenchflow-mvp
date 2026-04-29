import { validateSolanaAddress } from "@trenchflow/solana";

describe("validateSolanaAddress", () => {
  it("accepts valid addresses", () => {
    const result = validateSolanaAddress("So11111111111111111111111111111111111111112");
    expect(result.valid).toBe(true);
  });

  it("rejects invalid addresses", () => {
    const result = validateSolanaAddress("invalid-address");
    expect(result.valid).toBe(false);
  });
});
