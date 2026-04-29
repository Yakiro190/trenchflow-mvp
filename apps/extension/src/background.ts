export {};

const DETECTION_PREFIX = "trenchflow.tab.";
const WATCHLIST_KEY = "trenchflow.watchlist";
const SETTINGS_KEY = "trenchflow.settings.v2";
const AUDIT_LOG_KEY = "trenchflow.auditlog.v1";

interface ExtensionSettings {
  paused: boolean;
  autoScan: boolean;
  apiBaseUrl: string;
  appBaseUrl: string;
  trackedDomains: string[];
}

interface AuditLogEntry {
  domain: string;
  count: number;
  timestamp: string;
}

const defaultSettings: ExtensionSettings = {
  paused: false,
  autoScan: false,
  apiBaseUrl: __API_BASE_URL__,
  appBaseUrl: __APP_BASE_URL__,
  trackedDomains: [
    "x.com",
    "twitter.com",
    "web.telegram.org",
    "discord.com",
    "axiom.trade",
    "photon-sol.tinyastro.io",
    "gmgn.ai",
    "dexscreener.com",
    "birdeye.so"
  ]
};

async function loadSettings(): Promise<ExtensionSettings> {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  return {
    ...defaultSettings,
    ...(data[SETTINGS_KEY] as Partial<ExtensionSettings> | undefined)
  };
}

async function saveSettings(settings: ExtensionSettings) {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

async function appendAuditLog(entry: AuditLogEntry) {
  const data = await chrome.storage.local.get(AUDIT_LOG_KEY);
  const current = Array.isArray(data[AUDIT_LOG_KEY]) ? (data[AUDIT_LOG_KEY] as AuditLogEntry[]) : [];
  const next = [entry, ...current].slice(0, 250);
  await chrome.storage.local.set({ [AUDIT_LOG_KEY]: next });
}

function domainFromUrl(url?: string | null): string {
  if (!url) return "";
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function originPatternFromUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return `${parsed.protocol}//${parsed.hostname}/*`;
  } catch {
    return null;
  }
}

async function runScanOnTab(tabId: number, url?: string | null) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  } catch {
    if (url) {
      await appendAuditLog({
        domain: domainFromUrl(url),
        count: 0,
        timestamp: new Date().toISOString()
      });
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  const existing = await chrome.storage.local.get(SETTINGS_KEY);
  if (!existing[SETTINGS_KEY]) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: defaultSettings });
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  await chrome.sidePanel.open({ tabId: tab.id });
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete") return;

  const settings = await loadSettings();
  if (!settings.autoScan || settings.paused) return;

  const hostname = domainFromUrl(tab.url);
  if (!hostname || !settings.trackedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)))
    return;

  const originPattern = originPatternFromUrl(tab.url);
  if (!originPattern) return;

  const hasPermission = await chrome.permissions.contains({ origins: [originPattern] });
  if (!hasPermission) return;

  await runScanOnTab(tabId, tab.url);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "TF_SCAN_RESULT") {
    const tabId = sender.tab?.id;
    if (!tabId) return;

    const key = `${DETECTION_PREFIX}${tabId}`;
    chrome.storage.session
      .set({ [key]: message.addresses ?? [] })
      .then(async () => {
        await appendAuditLog({
          domain: typeof message.domain === "string" ? message.domain : "unknown",
          count: typeof message.count === "number" ? message.count : 0,
          timestamp: typeof message.timestamp === "string" ? message.timestamp : new Date().toISOString()
        });
        sendResponse({ ok: true });
      })
      .catch(() => {
        sendResponse({ ok: false });
      });

    return true;
  }

  if (message?.type === "TF_SCAN_CURRENT_TAB") {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
      const active = tabs[0];
      if (!active?.id) {
        sendResponse({ ok: false, error: "No active tab" });
        return;
      }

      await runScanOnTab(active.id, active.url);
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message?.type === "TF_GET_PANEL_STATE") {
    Promise.all([
      chrome.tabs.query({ active: true, currentWindow: true }),
      loadSettings(),
      chrome.storage.local.get(AUDIT_LOG_KEY),
      chrome.permissions.getAll()
    ]).then(async ([tabs, settings, auditData, permissions]) => {
      const activeTab = tabs[0];
      const tabId = activeTab?.id ?? null;
      let addresses: string[] = [];

      if (tabId) {
        const key = `${DETECTION_PREFIX}${tabId}`;
        const session = await chrome.storage.session.get(key);
        addresses = Array.isArray(session[key]) ? (session[key] as string[]) : [];
      }

      sendResponse({
        ok: true,
        settings,
        addresses,
        tabId,
        url: activeTab?.url ?? "",
        auditLog: Array.isArray(auditData[AUDIT_LOG_KEY]) ? auditData[AUDIT_LOG_KEY] : [],
        grantedOrigins: permissions.origins ?? []
      });
    });
    return true;
  }

  if (message?.type === "TF_UPDATE_SETTINGS") {
    loadSettings().then(async (current) => {
      const next: ExtensionSettings = {
        ...current,
        ...(typeof message.settings === "object" ? message.settings : {})
      };
      await saveSettings(next);
      sendResponse({ ok: true, settings: next });
    });
    return true;
  }

  if (message?.type === "TF_REQUEST_HOST_PERMISSION") {
    const origin = typeof message.origin === "string" ? message.origin : "";
    if (!origin) {
      sendResponse({ ok: false, error: "Missing origin" });
      return;
    }

    chrome.permissions.request({ origins: [origin] }).then((granted) => {
      sendResponse({ ok: granted });
    });
    return true;
  }

  if (message?.type === "TF_REMOVE_HOST_PERMISSION") {
    const origin = typeof message.origin === "string" ? message.origin : "";
    if (!origin) {
      sendResponse({ ok: false, error: "Missing origin" });
      return;
    }

    chrome.permissions.remove({ origins: [origin] }).then((removed) => {
      sendResponse({ ok: removed });
    });
    return true;
  }

  if (message?.type === "TF_OPEN_TERMINAL") {
    loadSettings().then((settings) => {
      const address = encodeURIComponent(message.address ?? "");
      const base = settings.appBaseUrl || "http://localhost:3000";
      chrome.tabs
        .create({ url: `${base.replace(/\/$/, "")}/app?address=${address}` })
        .then(() => sendResponse({ ok: true }));
    });
    return true;
  }

  if (message?.type === "TF_ADD_WATCHLIST") {
    chrome.storage.local.get(WATCHLIST_KEY).then((data) => {
      const list = Array.isArray(data[WATCHLIST_KEY]) ? data[WATCHLIST_KEY] : [];
      list.unshift(message.item);
      chrome.storage.local.set({ [WATCHLIST_KEY]: list.slice(0, 100) }).then(() => {
        sendResponse({ ok: true });
      });
    });
    return true;
  }
});
