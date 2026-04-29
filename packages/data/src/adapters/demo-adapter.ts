import type { TokenMarketDataset } from "@trenchflow/types";
import { buildMeta, type MarketDataProvider } from "../types";

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function ratio(seed: number, min: number, max: number): number {
  return min + ((seed % 1000) / 1000) * (max - min);
}

const SYMBOLS = ["TRNCH", "ALPHA", "FLOW", "WARP", "SPRK", "RUSH", "TIDE"];
const NAMES = ["Trench Wave", "Alpha Drift", "Flow Reactor", "Liquidity Rift", "Pulse Mint", "Warp Candle"];

function makeDataset(address: string): TokenMarketDataset {
  const seed = hashString(address);
  const symbol = SYMBOLS[seed % SYMBOLS.length] ?? "TRNCH";
  const name = NAMES[(seed >> 3) % NAMES.length] ?? "Trench Wave";
  const buyCount5m = Math.round(ratio(seed >> 1, 12, 240));

  return {
    meta: buildMeta({ source: "demo", demo: true, confidence: "low", stale: false }),
    overview: {
      address,
      symbol,
      name,
      priceUsd: Number(ratio(seed, 0.000002, 0.02).toFixed(8)),
      marketCapUsd: Math.round(ratio(seed >> 2, 400_000, 120_000_000)),
      volume24hUsd: Math.round(ratio(seed >> 4, 80_000, 8_500_000)),
      priceChange1hPct: Number(ratio(seed >> 6, -24, 29).toFixed(2)),
      pairUrl: `https://dexscreener.com/solana/${address}`
    },
    liquidity: {
      liquidityUsd: Math.round(ratio(seed >> 7, 8_000, 2_400_000)),
      lockedRatio: Number(ratio(seed >> 8, 0.18, 0.93).toFixed(2)),
      poolCount: Math.round(ratio(seed >> 9, 1, 4)),
      liquidityStability: Number(ratio(seed >> 10, 0.2, 0.95).toFixed(2))
    },
    holders: {
      top10Concentration: Number(ratio(seed >> 11, 10, 52).toFixed(2)),
      top20Concentration: Number(ratio(seed >> 12, 20, 67).toFixed(2)),
      uniqueHolders: Math.round(ratio(seed >> 13, 200, 12000)),
      freshWalletRatio: Number(ratio(seed >> 14, 0.03, 0.58).toFixed(2)),
      smartWalletOverlap: Number(ratio(seed >> 15, 0.01, 0.54).toFixed(2))
    },
    trades: {
      buyCount5m,
      sellCount5m: Math.round(ratio(seed >> 16, 8, 220)),
      buyVolume5mUsd: Math.round(ratio(seed >> 17, 2_500, 520_000)),
      sellVolume5mUsd: Math.round(ratio(seed >> 18, 2_000, 500_000)),
      bundleConcentration: Number(ratio(seed >> 19, 2, 42).toFixed(2)),
      botRepeatPattern: Number(ratio(seed >> 20, 0.02, 0.4).toFixed(2))
    },
    social: {
      mentionsPerMinute: Number(ratio(seed >> 21, 0.1, 12).toFixed(2)),
      socialVelocity: Number(ratio(seed >> 22, 0.2, 9.9).toFixed(2)),
      socialAcceleration: Number(ratio(seed >> 23, 0.02, 0.95).toFixed(2)),
      sourceCount: Math.round(ratio(seed >> 24, 1, 4))
    },
    dev: {
      previousLaunches: Math.round(ratio(seed >> 25, 0, 11)),
      rugLikeHistory: Number(ratio(seed >> 26, 0, 0.65).toFixed(2)),
      linkedFundingWallets: Math.round(ratio(seed >> 27, 0, 8)),
      earlySupplyConcentration: Number(ratio(seed >> 28, 0.05, 0.9).toFixed(2)),
      liquidityRemovalBehavior: Number(ratio(seed >> 29, 0, 0.75).toFixed(2)),
      repeatedDeployerPattern: Number(ratio(seed >> 30, 0, 0.82).toFixed(2)),
      devWallet: `${address.slice(0, 4)}...${address.slice(-4)}`
    }
  };
}

export class DemoMarketDataAdapter implements MarketDataProvider {
  readonly name = "demo" as const;

  async getMeta() {
    return buildMeta({ source: "demo", demo: true, confidence: "low" });
  }

  async getTokenDataset(address: string): Promise<TokenMarketDataset> {
    return makeDataset(address);
  }

  async getTokenOverview(address: string) {
    return makeDataset(address).overview;
  }

  async getTokenLiquidity(address: string) {
    return makeDataset(address).liquidity;
  }

  async getTokenHolders(address: string) {
    return makeDataset(address).holders;
  }

  async getTokenTrades(address: string) {
    return makeDataset(address).trades;
  }

  async getTokenSocialSignals(address: string) {
    return makeDataset(address).social;
  }

  async getTokenDevSignals(address: string) {
    return makeDataset(address).dev;
  }
}
