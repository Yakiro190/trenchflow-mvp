export {};

const siteListEl = document.getElementById("site-list") as HTMLDivElement;
const apiUrlInput = document.getElementById("api-url") as HTMLInputElement;
const appUrlInput = document.getElementById("app-url") as HTMLInputElement;
const saveUrlsButton = document.getElementById("save-urls") as HTMLButtonElement;
const customDomainInput = document.getElementById("custom-domain") as HTMLInputElement;
const addCustomButton = document.getElementById("add-custom") as HTMLButtonElement;
const pauseScanner = document.getElementById("pause-scanner") as HTMLInputElement;
const autoScan = document.getElementById("auto-scan") as HTMLInputElement;
const statusEl = document.getElementById("status") as HTMLParagraphElement;

const DEFAULT_SITES = [
  "https://x.com/*",
  "https://twitter.com/*",
  "https://web.telegram.org/*",
  "https://discord.com/*",
  "https://axiom.trade/*",
  "https://photon-sol.tinyastro.io/*",
  "https://gmgn.ai/*",
  "https://dexscreener.com/*",
  "https://birdeye.so/*"
] as const;

type PanelState = {
  ok: boolean;
  settings: {
    paused: boolean;
    autoScan: boolean;
    apiBaseUrl: string;
    appBaseUrl: string;
    trackedDomains: string[];
  };
  grantedOrigins: string[];
};

function setStatus(message: string) {
  statusEl.textContent = message;
}

async function sendMessage<T = unknown>(message: Record<string, unknown>) {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

function toHostname(originPattern: string): string {
  try {
    const value = originPattern.replace("/*", "");
    return new URL(value).hostname;
  } catch {
    return originPattern;
  }
}

async function refresh() {
  const state = await sendMessage<PanelState>({ type: "TF_GET_PANEL_STATE" });

  apiUrlInput.value = state.settings.apiBaseUrl;
  appUrlInput.value = state.settings.appBaseUrl;
  pauseScanner.checked = state.settings.paused;
  autoScan.checked = state.settings.autoScan;

  siteListEl.innerHTML = "";

  for (const origin of DEFAULT_SITES) {
    const row = document.createElement("div");
    row.className = "site-row";

    const label = document.createElement("span");
    label.textContent = toHostname(origin);

    const button = document.createElement("button");
    const granted = state.grantedOrigins.includes(origin);
    button.textContent = granted ? "Revoke" : "Grant";

    button.addEventListener("click", async () => {
      if (granted) {
        await sendMessage({ type: "TF_REMOVE_HOST_PERMISSION", origin });
      } else {
        await sendMessage({ type: "TF_REQUEST_HOST_PERMISSION", origin });
      }
      await refresh();
    });

    row.appendChild(label);
    row.appendChild(button);
    siteListEl.appendChild(row);
  }
}

saveUrlsButton.addEventListener("click", async () => {
  await sendMessage({
    type: "TF_UPDATE_SETTINGS",
    settings: {
      apiBaseUrl: apiUrlInput.value.trim(),
      appBaseUrl: appUrlInput.value.trim()
    }
  });
  setStatus("URLs saved.");
});

pauseScanner.addEventListener("change", async () => {
  await sendMessage({ type: "TF_UPDATE_SETTINGS", settings: { paused: pauseScanner.checked } });
  setStatus(pauseScanner.checked ? "Scanner paused." : "Scanner resumed.");
});

autoScan.addEventListener("change", async () => {
  await sendMessage({ type: "TF_UPDATE_SETTINGS", settings: { autoScan: autoScan.checked } });
  setStatus(autoScan.checked ? "Auto-scan enabled." : "Auto-scan disabled.");
});

addCustomButton.addEventListener("click", async () => {
  const value = customDomainInput.value.trim();
  if (!value) return;

  const origin = value.startsWith("http") ? `${new URL(value).origin}/*` : `https://${value.replace(/\/$/, "")}/*`;
  await sendMessage({ type: "TF_REQUEST_HOST_PERMISSION", origin });
  customDomainInput.value = "";
  setStatus(`Granted ${origin}`);
  await refresh();
});

refresh();
