/** @vitest-environment jsdom */

import {
  extractSolanaAddressesFromText,
  findSolanaAddressesInDocument
} from "../apps/extension/src/lib/address-extractor";

describe("extension extraction utilities", () => {
  it("does not scan inside input fields", () => {
    document.body.innerHTML = `<input value="So11111111111111111111111111111111111111112" /><div>abc</div>`;
    const result = findSolanaAddressesInDocument(document.body);
    expect(result).toHaveLength(0);
  });

  it("returns unique addresses only", () => {
    const text = `
      So11111111111111111111111111111111111111112
      So11111111111111111111111111111111111111112
    `;
    const result = extractSolanaAddressesFromText(text);
    expect(result).toEqual(["So11111111111111111111111111111111111111112"]);
  });
});
