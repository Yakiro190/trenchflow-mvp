export {};

type TokenReport = {
  meta: {
    source: string;
    demo: boolean;
    fetchedAt: string;
    confidence: string;
    stale: boolean;
  };
  address: string;
  tokenName: string;
  tokenSymbol: string;
  humanFlow: { score: number; label: string };
  devRisk: { score: number; label: string };
  caution: { level: string; recommendation: string; blockers: string[] };
  metrics: {
    bundleConcentration: number;
    liquidityUsd: number;
    holdersConcentrationTop10: number;
    smartWalletOverlap: number;
    freshWalletSwarmWarning: boolean;
    socialVelocity: number;
  };
};

type PanelState = {
  ok: boolean;
  settings: {
    paused: boolean;
    autoScan: boolean;
    apiBaseUrl: string;
    appBaseUrl: string;
    trackedDomains: string[];
  };
  addresses: string[];
  tabId: number | null;
  url: string;
  auditLog: Array<{ domain: string; count: number; timestamp: string }>;
  grantedOrigins: string[];
};

const detectionsEl = document.getElementById("detections") as HTMLDivElement;
const analysisEl = document.getElementById("analysis") as HTMLDivElement;
const statusPillEl = document.getElementById("status-pill") as HTMLSpanElement;
const demoBadgeEl = document.getElementById("demo-badge") as HTMLSpanElement;
const analyzeButton = document.getElementById("analyze-btn") as HTMLButtonElement;
const openTerminalButton = document.getElementById("open-terminal-btn") as HTMLButtonElement;
const copyButton = document.getElementById("copy-btn") as HTMLButtonElement;
const watchlistButton = document.getElementById("watchlist-btn") as HTMLButtonElement;
const scanButton = document.getElementById("scan-btn") as HTMLButtonElement;
const pauseScanner = document.getElementById("pause-scanner") as HTMLInputElement;
const autoScan = document.getElementById("auto-scan") as HTMLInputElement;
const grantedOriginsEl = document.getElementById("granted-origins") as HTMLDivElement;
const auditLogEl = document.getElementById("audit-log") as HTMLDivElement;
const openOptionsButton = document.getElementById("open-options-btn") as HTMLButtonElement;

let detections: string[] = [];
let selectedAddress: string | null = null;
let currentReport: TokenReport | null = null;
let panelState: PanelState | null = null;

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

function initTabs() {
  const tabButtons = document.querySelectorAll<HTMLButtonElement>("#tabs [data-tab]");
  const sections = document.querySelectorAll<HTMLElement>(".tab");

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.tab;
      tabButtons.forEach((entry) => entry.classList.remove("active"));
      sections.forEach((section) => section.classList.remove("active"));

      button.classList.add("active");
      document.getElementById(`tab-${target}`)?.classList.add("active");
    });
  });
}

function renderDetections() {
  detectionsEl.innerHTML = "";

  if (!detections.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "No addresses detected yet. Click scan.";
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
  if (report.meta.demo) {
    demoBadgeEl.classList.remove("hidden");
  } else {
    demoBadgeEl.classList.add("hidden");
  }

  const rows = [
    ["Token", `${report.tokenName} (${report.tokenSymbol})`],
    ["Address", shortAddress(report.address)],
    ["Source", `${report.meta.source}${report.meta.stale ? " (stale)" : ""}`],
    ["Updated", new Date(report.meta.fetchedAt).toLocaleTimeString()],
    ["Confidence", report.meta.confidence],
    ["HumanFlow", `${report.humanFlow.score} (${report.humanFlow.label})`],
    ["DevRisk", `${report.devRisk.score} (${report.devRisk.label})`],
    ["Liquidity", formatUsd(report.metrics.liquidityUsd)],
    ["Bundle", percentage(report.metrics.bundleConcentration)],
    ["Holders top10", percentage(report.metrics.holdersConcentrationTop10)],
    ["Smart overlap", percentage(report.metrics.smartWalletOverlap * 100)],
    ["Social velocity", String(report.metrics.socialVelocity)],
    ["Caution", `${report.caution.level} — ${report.caution.recommendation}`]
  ] as const;

  for (const [label, value] of rows) {
    const row = document.createElement("div");
    row.className = "metric";

    const left = document.createElement("span");
    left.textContent = label;

    const right = document.createElement("span");
    right.textContent = value;
    if (label === "HumanFlow") right.classList.add("good");
    if (label === "DevRisk" || label === "Caution") right.classList.add("bad");

    row.appendChild(left);
    row.appendChild(right);
    analysisEl.appendChild(row);
  }
}

function renderPermissions() {
  if (!panelState) return;

  pauseScanner.checked = panelState.settings.paused;
  autoScan.checked = panelState.settings.autoScan;

  grantedOriginsEl.innerHTML = "";
  if (!panelState.grantedOrigins.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "No host permissions granted yet.";
    grantedOriginsEl.appendChild(empty);
    return;
  }

  panelState.grantedOrigins.forEach((origin) => {
    const item = document.createElement("div");
    item.className = "item";
    item.textContent = origin;
    grantedOriginsEl.appendChild(item);
  });
}

function renderAuditLog() {
  if (!panelState) return;

  auditLogEl.innerHTML = "";

  if (!panelState.auditLog.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "No scans logged yet.";
    auditLogEl.appendChild(empty);
    return;
  }

  panelState.auditLog.slice(0, 20).forEach((entry) => {
    const item = document.createElement("div");
    item.className = "item";
    item.textContent = `${entry.domain} · ${entry.count} matches · ${new Date(entry.timestamp).toLocaleString()}`;
    auditLogEl.appendChild(item);
  });
}

async function analyzeSelectedAddress() {
  if (!selectedAddress) return;

  const apiBase = panelState?.settings.apiBaseUrl || "http://localhost:4001";

  setStatus("Analyzing...");
  analyzeButton.disabled = true;

  try {
    const response = await fetch(
      `${apiBase.replace(/\/$/, "")}/api/analyze-token?address=${encodeURIComponent(selectedAddress)}`
    );
    if (!response.ok) {
      throw new Error(`API error (${response.status})`);
    }

    const json = (await response.json()) as { data: TokenReport };
    currentReport = json.data;
    renderAnalysis(currentReport);
    setStatus("Analysis ready");
  } catch {
    setStatus("API unavailable");
  } finally {
    analyzeButton.disabled = false;
  }
}

async function refreshPanelState() {
  const state = await sendMessage<PanelState>({ type: "TF_GET_PANEL_STATE" });
  panelState = state;
  detections = state.addresses ?? [];

  if (!selectedAddress && detections.length) {
    selectedAddress = detections[0] ?? null;
  }

  renderDetections();
  renderPermissions();
  renderAuditLog();

  setStatus(detections.length ? `${detections.length} detected` : "Ready");
}

scanButton.addEventListener("click", async () => {
  await sendMessage({ type: "TF_SCAN_CURRENT_TAB" });
  setTimeout(() => {
    refreshPanelState();
  }, 300);
});

analyzeButton.addEventListener("click", analyzeSelectedAddress);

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
  const report = currentReport;
  await sendMessage({
    type: "TF_ADD_WATCHLIST",
    item: {
      id: `ext-${Date.now()}`,
      tokenAddress: selectedAddress,
      tokenName: report?.tokenName ?? "Unknown",
      tokenSymbol: report?.tokenSymbol ?? "UNK",
      priceUsd: 0,
      humanFlowScore: report?.humanFlow.score ?? 0,
      devRiskScore: report?.devRisk.score ?? 100,
      lastSignal: "Added from extension",
      createdAt: new Date().toISOString()
    }
  });
  setStatus("Added to watchlist");
});

pauseScanner.addEventListener("change", async () => {
  if (!panelState) return;
  panelState.settings.paused = pauseScanner.checked;
  await sendMessage({ type: "TF_UPDATE_SETTINGS", settings: { paused: panelState.settings.paused } });
});

autoScan.addEventListener("change", async () => {
  if (!panelState) return;
  panelState.settings.autoScan = autoScan.checked;
  await sendMessage({ type: "TF_UPDATE_SETTINGS", settings: { autoScan: panelState.settings.autoScan } });
});

openOptionsButton.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

initTabs();
refreshPanelState();
setInterval(refreshPanelState, 5000);
