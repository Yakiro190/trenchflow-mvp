/** @vitest-environment jsdom */

import { extractSolanaAddressesFromText, isIgnoredElement } from "../apps/extension/src/lib/address-extractor";

describe("extension address extraction", () => {
  it("extracts valid addresses only", () => {
    const text = "alpha So11111111111111111111111111111111111111112 beta invalidAddress";
    const addresses = extractSolanaAddressesFromText(text);

    expect(addresses).toContain("So11111111111111111111111111111111111111112");
    expect(addresses).toHaveLength(1);
  });

  it("ignores input fields", () => {
    const input = document.createElement("input");
    expect(isIgnoredElement(input)).toBe(true);
  });
});
