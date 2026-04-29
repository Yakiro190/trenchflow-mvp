import { extractSolanaAddressesFromText, isIgnoredElement } from "./lib/address-extractor.js";

const HIGHLIGHT_CLASS = "trenchflow-ca-highlight";

function ensureStyle() {
  if (document.getElementById("trenchflow-style")) return;

  const style = document.createElement("style");
  style.id = "trenchflow-style";
  style.textContent = `
    .${HIGHLIGHT_CLASS} {
      border-bottom: 1px dashed rgba(59, 249, 109, 0.9);
      background: rgba(59, 249, 109, 0.08);
      color: inherit;
      cursor: pointer;
      border-radius: 2px;
      padding: 0 1px;
    }
  `;

  document.documentElement.appendChild(style);
}

function highlightNode(textNode: Text, found: Set<string>) {
  const source = textNode.textContent;
  if (!source || source.length < 32 || source.length > 5000) return;

  if (!textNode.parentElement || isIgnoredElement(textNode.parentElement)) return;
  if (textNode.parentElement.closest(`.${HIGHLIGHT_CLASS}`)) return;

  const matches = extractSolanaAddressesFromText(source);
  if (matches.length === 0) return;

  const fragment = document.createDocumentFragment();
  let cursor = 0;
  let replaced = false;

  for (const candidate of matches) {
    const start = source.indexOf(candidate, cursor);
    if (start === -1) continue;

    if (start > cursor) {
      fragment.appendChild(document.createTextNode(source.slice(cursor, start)));
    }

    const marker = document.createElement("span");
    marker.className = HIGHLIGHT_CLASS;
    marker.textContent = candidate;
    marker.setAttribute("data-trenchflow-ca", candidate);
    marker.title = "Detected Solana address";
    marker.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "TF_OPEN_TERMINAL", address: candidate });
    });

    fragment.appendChild(marker);
    found.add(candidate);
    cursor = start + candidate.length;
    replaced = true;
  }

  if (!replaced) return;

  if (cursor < source.length) {
    fragment.appendChild(document.createTextNode(source.slice(cursor)));
  }

  textNode.parentNode?.replaceChild(fragment, textNode);
}

function runSingleScan() {
  ensureStyle();

  const found = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

  let visited = 0;
  const maxNodes = 2200;

  while (walker.nextNode() && visited < maxNodes) {
    visited += 1;
    const node = walker.currentNode as Text;
    highlightNode(node, found);
  }

  chrome.runtime.sendMessage({
    type: "TF_SCAN_RESULT",
    addresses: Array.from(found),
    domain: window.location.hostname,
    count: found.size,
    timestamp: new Date().toISOString()
  });
}

runSingleScan();
