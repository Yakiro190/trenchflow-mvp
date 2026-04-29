const TAB_DETECTIONS_PREFIX = "trenchflow.tab.";
const WATCHLIST_KEY = "trenchflow.watchlist";

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  await chrome.sidePanel.open({ tabId: tab.id });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "TF_DETECTIONS") {
    const tabId = sender.tab?.id;
    if (!tabId) return;
    const key = `${TAB_DETECTIONS_PREFIX}${tabId}`;
    chrome.storage.session.set({ [key]: message.addresses ?? [] }).then(() => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message?.type === "TF_GET_ACTIVE_DETECTIONS") {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id) {
        sendResponse({ addresses: [], tabId: null });
        return;
      }
      const key = `${TAB_DETECTIONS_PREFIX}${activeTab.id}`;
      const stored = await chrome.storage.session.get(key);
      sendResponse({ addresses: stored[key] ?? [], tabId: activeTab.id, url: activeTab.url ?? "" });
    });
    return true;
  }

  if (message?.type === "TF_OPEN_TERMINAL") {
    const address = encodeURIComponent(message.address ?? "");
    chrome.tabs.create({ url: `http://localhost:3000/app?address=${address}` }).then(() => sendResponse({ ok: true }));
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
