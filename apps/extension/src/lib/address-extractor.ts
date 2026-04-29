import { PublicKey } from "@solana/web3.js";

export const SOLANA_CONTRACT_REGEX = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

export function isIgnoredElement(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return true;

  const tag = element.tagName.toLowerCase();
  if (["script", "style", "noscript", "textarea", "input", "button", "select", "option", "password"].includes(tag)) {
    return true;
  }

  if (element.closest("[contenteditable='true']")) {
    return true;
  }

  return false;
}

export function isValidSolanaAddress(value: string): boolean {
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

export function extractSolanaAddressesFromText(content: string): string[] {
  const matches = content.match(SOLANA_CONTRACT_REGEX) ?? [];
  const seen = new Set<string>();

  for (const match of matches) {
    if (isValidSolanaAddress(match)) {
      seen.add(match);
    }
  }

  return Array.from(seen);
}

export interface ScanOptions {
  maxNodes?: number;
  maxMatches?: number;
}

export function findSolanaAddressesInDocument(root: ParentNode, options?: ScanOptions): string[] {
  const maxNodes = options?.maxNodes ?? 1800;
  const maxMatches = options?.maxMatches ?? 300;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const results = new Set<string>();

  let visited = 0;

  while (walker.nextNode() && visited < maxNodes && results.size < maxMatches) {
    visited += 1;
    const node = walker.currentNode as Text;

    if (!node.textContent || node.textContent.length < 32) continue;
    if (isIgnoredElement(node.parentElement)) continue;

    const addresses = extractSolanaAddressesFromText(node.textContent);
    for (const address of addresses) {
      results.add(address);
      if (results.size >= maxMatches) break;
    }
  }

  return Array.from(results);
}
