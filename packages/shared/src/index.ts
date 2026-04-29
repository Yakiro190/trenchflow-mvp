import type { DevTraceReport, TokenAnalysisReport, WalletRadarRow, WatchlistItem } from "@trenchflow/types";

export const APP_NAME = "TrenchFlow";

export const DEMO_BADGE_TEXT = "Demo Data";

export const STORAGE_KEYS = {
  watchlist: "trenchflow.watchlist.v1",
  paperTrades: "trenchflow.paperTrades.v1",
  trackedWallets: "trenchflow.trackedWallets.v1",
  terminalHistory: "trenchflow.terminal.history.v1"
} as const;

export const SOLANA_ADDRESS_REGEX = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

export const DEMO_TOKEN_ADDRESSES = [
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6r5Bwa2w4Edk5Q9h",
  "7vfCXTUXx5W1VmK6v1Bev51HzP4fM9vDOMkMt2rt7Nm5"
];

const SYMBOLS = ["TRNCH", "ALPHA", "FLOW", "WARP", "SPRK", "TIDE", "MINT", "RUSH", "WAVE"];
const NAMES = ["Trench Wave", "Alpha Drift", "Flow Reactor", "Liquidity Rift", "Pulse Mint", "Warp Candle"];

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

function pick<T>(seed: number, list: T[]): T {
  return list[seed % list.length] as T;
}

export function buildDeterministicTokenMeta(address: string) {
  const seed = hashString(address);
  return {
    seed,
    tokenName: pick(seed, NAMES),
    tokenSymbol: pick(seed >> 3, SYMBOLS),
    priceUsd: Number(ratio(seed, 0.000002, 0.021).toFixed(6)),
    volume24hUsd: Math.round(ratio(seed >> 5, 120_000, 7_500_000)),
    marketCapUsd: Math.round(ratio(seed >> 8, 500_000, 120_000_000))
  };
}

export function buildDemoTokenAnalysisBase(address: string): Omit<TokenAnalysisReport, "humanFlow" | "devRisk" | "impulse" | "caution"> {
  const meta = buildDeterministicTokenMeta(address);
  const seed = meta.seed;

  const topHolderConcentration = Number(ratio(seed >> 2, 8, 45).toFixed(2));
  const bundleConcentration = Number(ratio(seed >> 4, 2, 36).toFixed(2));
  const freshWalletRatio = Number(ratio(seed >> 6, 0.05, 0.58).toFixed(2));

  return {
    demo: true,
    address,
    tokenName: meta.tokenName,
    tokenSymbol: meta.tokenSymbol,
    lastUpdatedAt: new Date().toISOString(),
    marketCapUsd: meta.marketCapUsd,
    priceUsd: meta.priceUsd,
    volume24hUsd: meta.volume24hUsd,
    metrics: {
      uniqueBuyers: Math.round(ratio(seed >> 1, 45, 1600)),
      buyerVelocity: Number(ratio(seed >> 7, 0.5, 13.8).toFixed(2)),
      topHolderConcentration,
      bundleConcentration,
      freshWalletRatio,
      botRepeatPattern: Number(ratio(seed >> 11, 0.01, 0.39).toFixed(2)),
      liquidityStability: Number(ratio(seed >> 13, 0.25, 0.97).toFixed(2)),
      liquidityUsd: Math.round(ratio(seed >> 15, 15_000, 1_500_000)),
      socialVelocity: Number(ratio(seed >> 9, 0.7, 9.2).toFixed(2)),
      smartWalletOverlap: Number(ratio(seed >> 17, 0, 0.55).toFixed(2)),
      freshWalletSwarmWarning: freshWalletRatio > 0.4,
      holdersConcentrationTop10: topHolderConcentration,
      devWallet: `${address.slice(0, 4)}...${address.slice(-4)}`
    }
  };
}

export const DEMO_WALLET_RADAR: WalletRadarRow[] = [
  {
    wallet: "8Ugbq1gQz5MWj9H3uDL8EjxNQbAh9Y9mMRe7R4knSL6c",
    label: "Momentum Hunter",
    winRate: 64,
    avgEntrySeconds: 38,
    recentBuys: ["TRNCH", "FLOW", "WARP"],
    devClusterLinkRisk: false,
    notes: "Front-runs breakouts, exits quickly."
  },
  {
    wallet: "Hc8hR7mQqg7dN3nM9Y7k6KXo9dSnvSNoakgW1ZWDHE4R",
    label: "Liquidity Sniper",
    winRate: 58,
    avgEntrySeconds: 21,
    recentBuys: ["SPRK", "RUSH"],
    devClusterLinkRisk: true,
    notes: "Linked to a frequent bundler source."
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
      rugLike: ratio(launchSeed >> 2, 0, 1) > 0.72
    };
  });

  const rugWarnings = launches.filter((item) => item.rugLike).map((item) => `${item.token} showed rug-like drawdown pattern.`);

  return {
    demo: true,
    wallet,
    previousLaunches: launches.length,
    migrationCount: Math.round(ratio(seed, 0, 8)),
    averageAthMultiple: Number((launches.reduce((acc, item) => acc + item.athMultiple, 0) / launches.length).toFixed(2)),
    rugWarnings: rugWarnings.length ? rugWarnings : ["No hard rug pattern in demo history."],
    linkedWallets: [
      "4S8d...3fQk",
      "7C2n...Pa9w",
      "Ck8v...1xMz"
    ],
    launches
  };
}

export function demoWatchlistSeed(): WatchlistItem[] {
  return DEMO_TOKEN_ADDRESSES.slice(0, 2).map((address, idx) => {
    const meta = buildDeterministicTokenMeta(address);
    return {
      id: `${address}-${idx}`,
      tokenAddress: address,
      tokenName: meta.tokenName,
      tokenSymbol: meta.tokenSymbol,
      priceUsd: meta.priceUsd,
      humanFlowScore: Math.round(ratio(meta.seed, 36, 87)),
      devRiskScore: Math.round(ratio(meta.seed >> 4, 12, 73)),
      lastSignal: idx === 0 ? "Smart wallet entry spike" : "Fresh wallet swarm",
      createdAt: new Date().toISOString()
    };
  });
}
