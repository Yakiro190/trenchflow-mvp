type TokenReport = {
  demo: boolean;
  address: string;
  tokenName: string;
  tokenSymbol: string;
  humanFlow: { score: number; label: string };
  devRisk: { score: number; label: string };
  caution: { level: string; recommendation: string };
  metrics: {
    bundleConcentration: number;
    liquidityUsd: number;
    holdersConcentrationTop10: number;
    smartWalletOverlap: number;
    freshWalletSwarmWarning: boolean;
    socialVelocity: number;
  };
};

const API_BASE = "http://localhost:4001";
const detectionsEl = document.getElementById("detections") as HTMLDivElement;
const analysisEl = document.getElementById("analysis") as HTMLDivElement;
const statusPillEl = document.getElementById("status-pill") as HTMLSpanElement;
const demoBadgeEl = document.getElementById("demo-badge") as HTMLSpanElement;
const analyzeButton = document.getElementById("analyze-btn") as HTMLButtonElement;
const openTerminalButton = document.getElementById("open-terminal-btn") as HTMLButtonElement;
const copyButton = document.getElementById("copy-btn") as HTMLButtonElement;
const watchlistButton = document.getElementById("watchlist-btn") as HTMLButtonElement;

let detections: string[] = [];
let selectedAddress: string | null = null;
let currentReport: TokenReport | null = null;

const setStatus = (text: string) => {
  statusPillEl.textContent = text;
};

function shortAddress(value: string) {
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function formatUsd(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function percentage(value: number) {
  return `${value.toFixed(2)}%`;
}

async function sendMessage<T = unknown>(message: Record<string, unknown>): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

function renderDetections() {
  detectionsEl.innerHTML = "";

  if (!detections.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "No Solana addresses found on this page yet.";
    detectionsEl.appendChild(empty);
    return;
  }

  detections.forEach((address) => {
    const button = document.createElement("button");
    button.className = `item ${selectedAddress === address ? "active" : ""}`;
    button.textContent = address;
    button.addEventListener("click", () => {
      selectedAddress = address;
      renderDetections();
    });
    detectionsEl.appendChild(button);
  });
}

function renderAnalysis(report: TokenReport | null) {
  analysisEl.innerHTML = "";
  if (!report) {
    analysisEl.className = "analysis empty";
    analysisEl.textContent = "Select an address and click Analyze.";
    demoBadgeEl.classList.add("hidden");
    return;
  }

  analysisEl.className = "analysis";
  if (report.demo) {
    demoBadgeEl.classList.remove("hidden");
  } else {
    demoBadgeEl.classList.add("hidden");
  }

  const metricGrid = document.createElement("div");
  metricGrid.className = "metric-grid";

  const rows = [
    ["Token", `${report.tokenName} (${report.tokenSymbol})`],
    ["Address", shortAddress(report.address)],
    ["HumanFlow", `${report.humanFlow.score} (${report.humanFlow.label})`],
    ["DevRisk", `${report.devRisk.score} (${report.devRisk.label})`],
    ["Bundle concentration", percentage(report.metrics.bundleConcentration)],
    ["Liquidity", formatUsd(report.metrics.liquidityUsd)],
    ["Top holder concentration", percentage(report.metrics.holdersConcentrationTop10)],
    ["Smart wallet overlap", percentage(report.metrics.smartWalletOverlap * 100)],
    ["Fresh wallet swarm", report.metrics.freshWalletSwarmWarning ? "Warning" : "Normal"],
    ["Social velocity", String(report.metrics.socialVelocity)],
    ["Caution", `${report.caution.level} — ${report.caution.recommendation}`],
    ["Decoder", "Available in full terminal before signature"]
  ] as const;

  for (const [label, value] of rows) {
    const item = document.createElement("div");
    item.className = "metric";

    const left = document.createElement("span");
    left.textContent = label;

    const right = document.createElement("span");
    right.textContent = value;
    if (label === "HumanFlow") right.classList.add("good");
    if (label === "DevRisk" || label === "Fresh wallet swarm") right.classList.add("bad");

    item.appendChild(left);
    item.appendChild(right);
    metricGrid.appendChild(item);
  }

  analysisEl.appendChild(metricGrid);
}

function buildLocalDemo(address: string): TokenReport {
  const scoreSeed = [...address].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const next = (offset: number, min: number, max: number) => {
    const normalized = ((scoreSeed + offset * 23) % 1000) / 1000;
    return min + normalized * (max - min);
  };

  const humanFlow = Math.round(next(1, 35, 85));
  const devRisk = Math.round(next(2, 10, 90));

  return {
    demo: true,
    address,
    tokenName: "Demo Token",
    tokenSymbol: `DM${address.slice(0, 2).toUpperCase()}`,
    humanFlow: { score: humanFlow, label: humanFlow > 70 ? "High" : "Moderate" },
    devRisk: { score: devRisk, label: devRisk > 65 ? "High" : "Moderate" },
    caution: {
      level: devRisk > 70 ? "High" : "Guarded",
      recommendation: "Demo fallback active. Verify route + instruction set in full terminal."
    },
    metrics: {
      bundleConcentration: Number(next(3, 4, 35).toFixed(2)),
      liquidityUsd: Math.round(next(4, 12_000, 1_800_000)),
      holdersConcentrationTop10: Number(next(5, 8, 56).toFixed(2)),
      smartWalletOverlap: Number(next(6, 0.02, 0.58).toFixed(2)),
      freshWalletSwarmWarning: next(7, 0, 1) > 0.6,
      socialVelocity: Number(next(8, 0.8, 8.5).toFixed(2))
    }
  };
}

async function fetchAnalysis(address: string): Promise<TokenReport> {
  try {
    const response = await fetch(`${API_BASE}/api/analyze-token?address=${encodeURIComponent(address)}`);
    if (!response.ok) throw new Error("API unavailable");
    const json = (await response.json()) as { data: TokenReport };
    return json.data;
  } catch {
    return buildLocalDemo(address);
  }
}

async function refreshDetections() {
  try {
    const result = await sendMessage<{ addresses: string[] }>({ type: "TF_GET_ACTIVE_DETECTIONS" });
    detections = result.addresses ?? [];
    if (!selectedAddress && detections.length) {
      selectedAddress = detections[0] || null;
    }
    renderDetections();
    setStatus(detections.length ? `${detections.length} detected` : "No contracts found");
  } catch {
    setStatus("Read error");
  }
}

analyzeButton.addEventListener("click", async () => {
  if (!selectedAddress) return;
  setStatus("Analyzing...");
  analyzeButton.disabled = true;
  currentReport = await fetchAnalysis(selectedAddress);
  renderAnalysis(currentReport);
  analyzeButton.disabled = false;
  setStatus("Analysis ready");
});

openTerminalButton.addEventListener("click", async () => {
  if (!selectedAddress) return;
  await sendMessage({ type: "TF_OPEN_TERMINAL", address: selectedAddress });
});

copyButton.addEventListener("click", async () => {
  if (!selectedAddress) return;
  await navigator.clipboard.writeText(selectedAddress);
  setStatus("Copied");
});

watchlistButton.addEventListener("click", async () => {
  if (!selectedAddress) return;
  const report = currentReport ?? buildLocalDemo(selectedAddress);
  await sendMessage({
    type: "TF_ADD_WATCHLIST",
    item: {
      id: `ext-${Date.now()}`,
      tokenAddress: selectedAddress,
      tokenName: report.tokenName,
      tokenSymbol: report.tokenSymbol,
      priceUsd: 0,
      humanFlowScore: report.humanFlow.score,
      devRiskScore: report.devRisk.score,
      lastSignal: "Added from extension",
      createdAt: new Date().toISOString()
    }
  });
  setStatus("Added to watchlist");
});

refreshDetections();
renderAnalysis(null);
setInterval(refreshDetections, 4000);
