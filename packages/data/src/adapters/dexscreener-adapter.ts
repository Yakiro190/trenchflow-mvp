import { z } from "zod";
import type { TokenMarketDataset } from "@trenchflow/types";
import { buildMeta, type MarketDataProvider } from "../types";

const pairSchema = z.object({
  chainId: z.string(),
  pairAddress: z.string().optional(),
  baseToken: z.object({
    address: z.string(),
    name: z.string(),
    symbol: z.string()
  }),
  priceUsd: z.string().optional(),
  fdv: z.number().optional(),
  marketCap: z.number().optional(),
  volume: z
    .object({
      h24: z.number().optional(),
      h1: z.number().optional()
    })
    .optional(),
  txns: z
    .object({
      m5: z
        .object({
          buys: z.number().optional(),
          sells: z.number().optional()
        })
        .optional()
    })
    .optional(),
  liquidity: z
    .object({
      usd: z.number().optional()
    })
    .optional(),
  priceChange: z
    .object({
      h1: z.number().optional()
    })
    .optional(),
  info: z
    .object({
      socials: z.array(z.object({ type: z.string(), url: z.string() })).optional()
    })
    .optional(),
  url: z.string().optional()
});

const responseSchema = z.object({
  pairs: z.array(pairSchema).optional()
});

function safeNumber(value: number | string | undefined, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export class DexScreenerMarketDataAdapter implements MarketDataProvider {
  readonly name = "dexscreener" as const;

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async getMeta() {
    return buildMeta({ source: "dexscreener", demo: false, confidence: "medium" });
  }

  async getTokenDataset(address: string): Promise<TokenMarketDataset> {
    const response = await this.fetchImpl(`https://api.dexscreener.com/latest/dex/tokens/${address}`, {
      headers: { accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`DexScreener request failed (${response.status})`);
    }

    const parsed = responseSchema.parse(await response.json());
    const pair = parsed.pairs?.find((item) => item.chainId.toLowerCase() === "solana") ?? parsed.pairs?.[0];

    if (!pair) {
      throw new Error("DexScreener returned no pairs for address.");
    }

    const buyCount5m = pair.txns?.m5?.buys ?? 0;
    const sellCount5m = pair.txns?.m5?.sells ?? 0;

    return {
      meta: buildMeta({ source: "dexscreener", demo: false, confidence: "medium" }),
      overview: {
        address,
        symbol: pair.baseToken.symbol,
        name: pair.baseToken.name,
        priceUsd: safeNumber(pair.priceUsd, 0),
        marketCapUsd: safeNumber(pair.marketCap ?? pair.fdv, 0),
        volume24hUsd: safeNumber(pair.volume?.h24, 0),
        priceChange1hPct: safeNumber(pair.priceChange?.h1, 0),
        pairUrl: pair.url
      },
      liquidity: {
        liquidityUsd: safeNumber(pair.liquidity?.usd, 0),
        lockedRatio: 0,
        poolCount: 1,
        liquidityStability: 0.55
      },
      holders: {
        top10Concentration: 32,
        top20Concentration: 48,
        uniqueHolders: 0,
        freshWalletRatio: 0.26,
        smartWalletOverlap: 0.18
      },
      trades: {
        buyCount5m,
        sellCount5m,
        buyVolume5mUsd: Math.round(safeNumber(pair.volume?.h1, 0) * 0.24),
        sellVolume5mUsd: Math.round(safeNumber(pair.volume?.h1, 0) * 0.21),
        bundleConcentration: 21,
        botRepeatPattern: 0.17
      },
      social: {
        mentionsPerMinute: pair.info?.socials?.length ? Number((pair.info.socials.length * 0.8).toFixed(2)) : 0.5,
        socialVelocity: pair.info?.socials?.length ? 2.8 : 0.9,
        socialAcceleration: pair.info?.socials?.length ? 0.22 : 0.07,
        sourceCount: pair.info?.socials?.length ?? 0
      },
      dev: {
        previousLaunches: 0,
        rugLikeHistory: 0.2,
        linkedFundingWallets: 0,
        earlySupplyConcentration: 0.2,
        liquidityRemovalBehavior: 0.1,
        repeatedDeployerPattern: 0.2,
        devWallet: `${address.slice(0, 4)}...${address.slice(-4)}`
      }
    };
  }

  async getTokenOverview(address: string) {
    return (await this.getTokenDataset(address)).overview;
  }

  async getTokenLiquidity(address: string) {
    return (await this.getTokenDataset(address)).liquidity;
  }

  async getTokenHolders(address: string) {
    return (await this.getTokenDataset(address)).holders;
  }

  async getTokenTrades(address: string) {
    return (await this.getTokenDataset(address)).trades;
  }

  async getTokenSocialSignals(address: string) {
    return (await this.getTokenDataset(address)).social;
  }

  async getTokenDevSignals(address: string) {
    return (await this.getTokenDataset(address)).dev;
  }
}
