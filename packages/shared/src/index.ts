import type { DevTraceReport, SourceMeta, WalletRadarRow, WatchlistItem } from "@trenchflow/types";

export * from "./analysis";

export const APP_NAME = "TrenchFlow";

export const DEMO_BADGE_TEXT = "Demo Data";

export const STORAGE_KEYS = {
  watchlist: "trenchflow.watchlist.v2",
  paperTrades: "trenchflow.paperTrades.v2",
  trackedWallets: "trenchflow.trackedWallets.v2",
  terminalHistory: "trenchflow.terminal.history.v2",
  extensionSettings: "trenchflow.extension.settings.v1"
} as const;

export const SOLANA_ADDRESS_REGEX = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

export const DEFAULT_ALLOWED_SCAN_SITES = [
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

export const DEMO_TOKEN_ADDRESSES = [
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6r5Bwa2w4Edk5Q9h",
  "7vfCXTUXx5W1VmK6v1Bev51HzP4fM9vDOMkMt2rt7Nm5"
];

const SYMBOLS = ["TRNCH", "ALPHA", "FLOW", "WARP", "SPRK", "TIDE", "MINT", "RUSH", "WAVE"];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function ratio(seed: number, min = 0, max = 1): number {
  const normalized = (seed % 1000) / 1000;
  return min + normalized * (max - min);
}

function pick<T>(seed: number, list: readonly T[]): T {
  return list[seed % list.length] as T;
}

const demoMeta = (): SourceMeta => ({
  source: "demo",
  demo: true,
  fetchedAt: new Date().toISOString(),
  confidence: "low",
  stale: false
});

export const DEMO_WALLET_RADAR: WalletRadarRow[] = [
  {
    wallet: "8Ugbq1gQz5MWj9H3uDL8EjxNQbAh9Y9mMRe7R4knSL6c",
    label: "Momentum Hunter",
    winRate: 64,
    avgEntrySeconds: 38,
    recentBuys: ["TRNCH", "FLOW", "WARP"],
    devClusterLinkRisk: false,
    notes: "Front-runs breakouts, exits quickly.",
    qualityScore: 78,
    whyTracked: "Consistent early entries before velocity spikes.",
    confidence: "medium"
  },
  {
    wallet: "Hc8hR7mQqg7dN3nM9Y7k6KXo9dSnvSNoakgW1ZWDHE4R",
    label: "Liquidity Sniper",
    winRate: 58,
    avgEntrySeconds: 21,
    recentBuys: ["SPRK", "RUSH"],
    devClusterLinkRisk: true,
    notes: "Linked to a frequent bundler source.",
    qualityScore: 62,
    whyTracked: "Fast entries but occasional dev-linked flow.",
    confidence: "low"
  }
];

export function buildDemoDevTrace(wallet: string): DevTraceReport {
  const seed = hashString(wallet);
  const launches = Array.from({ length: 4 }, (_, index) => {
    const launchSeed = seed + index * 101;
    return {
      token: pick(launchSeed, SYMBOLS),
      launchDate: new Date(Date.now() - (index + 3) * 86400000 * 12).toISOString(),
      athMultiple: Number(ratio(launchSeed, 0.1, 9.4).toFixed(2)),
      rugLike: ratio(launchSeed >> 2, 0, 1) > 0.72,
      timeToDumpHours: Number(ratio(launchSeed >> 3, 1, 42).toFixed(1))
    };
  });

  const rugWarnings = launches
    .filter((item) => item.rugLike)
    .map((item) => `${item.token} showed rug-like drawdown pattern.`);

  return {
    meta: demoMeta(),
    wallet,
    previousLaunches: launches.length,
    migrationCount: Math.round(ratio(seed, 0, 8)),
    averageAthMultiple: Number(
      (launches.reduce((acc, item) => acc + item.athMultiple, 0) / launches.length).toFixed(2)
    ),
    rugWarnings: rugWarnings.length ? rugWarnings : ["No hard rug pattern in demo history."],
    linkedWallets: ["4S8d...3fQk", "7C2n...Pa9w", "Ck8v...1xMz"],
    launches,
    repeatMetadata: {
      tokenNamingPattern: "Ticker suffix reuse appears in 2/4 launches",
      fundingSourceReuse: "Single primary funding hub reused across launches",
      averageTimeToDumpHours: Number(
        (launches.reduce((sum, item) => sum + (item.timeToDumpHours ?? 0), 0) / launches.length).toFixed(1)
      ),
      migrationRate: Number(ratio(seed >> 5, 0.1, 0.8).toFixed(2))
    }
  };
}

export function demoWatchlistSeed(): WatchlistItem[] {
  return DEMO_TOKEN_ADDRESSES.slice(0, 2).map((address, idx) => {
    const seed = hashString(address);
    return {
      id: `${address}-${idx}`,
      tokenAddress: address,
      tokenName: idx === 0 ? "Trench Wave" : "Alpha Drift",
      tokenSymbol: idx === 0 ? "TRNCH" : "ALPH",
      priceUsd: Number(ratio(seed, 0.000002, 0.021).toFixed(6)),
      humanFlowScore: Math.round(ratio(seed, 36, 87)),
      devRiskScore: Math.round(ratio(seed >> 4, 12, 73)),
      lastSignal: idx === 0 ? "Smart wallet entry spike" : "Fresh wallet swarm",
      notes: "Demo seed item",
      tags: ["seed", "demo"],
      lastCheckedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  });
}
