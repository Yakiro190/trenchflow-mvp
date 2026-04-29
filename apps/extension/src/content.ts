import { PublicKey } from "@solana/web3.js";

const ADDRESS_REGEX = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;
const HIGHLIGHT_CLASS = "trenchflow-ca-highlight";
const MAX_TEXT_NODES = 2500;

function isIgnoredNode(node: Node): boolean {
  if (!(node.parentElement instanceof HTMLElement)) return true;
  const tag = node.parentElement.tagName.toLowerCase();
  if (["script", "style", "noscript", "textarea", "input", "button"].includes(tag)) return true;
  if (node.parentElement.closest("[contenteditable='true']")) return true;
  if (node.parentElement.closest(`.${HIGHLIGHT_CLASS}`)) return true;
  return false;
}

function isValidAddress(value: string): boolean {
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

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
    }
  `;
  document.documentElement.appendChild(style);
}

function collectTextNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode() && nodes.length < MAX_TEXT_NODES) {
    const current = walker.currentNode;
    if (current.nodeType !== Node.TEXT_NODE) continue;
    if (isIgnoredNode(current)) continue;
    const text = current.textContent;
    if (!text || text.length < 32) continue;
    if (!ADDRESS_REGEX.test(text)) continue;
    ADDRESS_REGEX.lastIndex = 0;
    nodes.push(current as Text);
  }
  return nodes;
}

function processTextNode(textNode: Text, found: Set<string>) {
  const source = textNode.textContent;
  if (!source) return;

  const matches = [...source.matchAll(ADDRESS_REGEX)];
  if (!matches.length) return;

  let cursor = 0;
  const fragment = document.createDocumentFragment();

  for (const match of matches) {
    const value = match[0];
    const index = match.index ?? 0;

    if (!isValidAddress(value)) continue;

    if (index > cursor) {
      fragment.appendChild(document.createTextNode(source.slice(cursor, index)));
    }

    const mark = document.createElement("span");
    mark.className = HIGHLIGHT_CLASS;
    mark.textContent = value;
    mark.setAttribute("data-trenchflow-ca", value);
    mark.title = "Detected Solana contract address";
    mark.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "TF_OPEN_TERMINAL", address: value });
    });
    fragment.appendChild(mark);

    found.add(value);
    cursor = index + value.length;
  }

  if (cursor === 0) return;
  if (cursor < source.length) {
    fragment.appendChild(document.createTextNode(source.slice(cursor)));
  }

  textNode.parentNode?.replaceChild(fragment, textNode);
}

function scanPage() {
  ensureStyle();
  const found = new Set<string>();
  const textNodes = collectTextNodes(document.body);
  for (const node of textNodes) {
    processTextNode(node, found);
  }

  chrome.runtime.sendMessage({
    type: "TF_DETECTIONS",
    addresses: [...found]
  });
}

let scheduled = false;
const scheduleScan = () => {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    scanPage();
  }, 300);
};

scanPage();

const observer = new MutationObserver(() => {
  scheduleScan();
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true
});
