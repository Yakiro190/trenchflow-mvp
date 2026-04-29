import type { ScoreConfidence, SourceMeta, TokenMarketDataset } from "@trenchflow/types";

export interface MarketDataProvider {
  readonly name: "demo" | "dexscreener" | "birdeye" | "solana-rpc";
  getTokenOverview(address: string): Promise<TokenMarketDataset["overview"]>;
  getTokenLiquidity(address: string): Promise<TokenMarketDataset["liquidity"]>;
  getTokenHolders(address: string): Promise<TokenMarketDataset["holders"]>;
  getTokenTrades(address: string): Promise<TokenMarketDataset["trades"]>;
  getTokenSocialSignals(address: string): Promise<TokenMarketDataset["social"]>;
  getTokenDevSignals(address: string): Promise<TokenMarketDataset["dev"]>;
  getMeta(): Promise<SourceMeta>;
  getTokenDataset(address: string): Promise<TokenMarketDataset>;
}

export interface DataProviderContext {
  now?: Date;
  staleAfterMs?: number;
}

export function buildMeta(input: {
  source: SourceMeta["source"];
  demo: boolean;
  confidence?: ScoreConfidence;
  fetchedAt?: string;
  stale?: boolean;
}): SourceMeta {
  return {
    source: input.source,
    demo: input.demo,
    confidence: input.confidence ?? (input.demo ? "low" : "medium"),
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
    stale: input.stale ?? false
  };
}
