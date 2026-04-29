import type { TokenMarketDataset } from "@trenchflow/types";
import { buildMeta, type MarketDataProvider } from "../types";

export class BirdeyeMarketDataAdapter implements MarketDataProvider {
  readonly name = "birdeye" as const;

  constructor(private readonly apiKey?: string) {}

  private ensureKey() {
    if (!this.apiKey) {
      throw new Error("Birdeye adapter is not configured. Missing BIRDEYE_API_KEY.");
    }
  }

  async getMeta() {
    return buildMeta({ source: "birdeye", demo: false, confidence: "medium" });
  }

  async getTokenDataset(address: string): Promise<TokenMarketDataset> {
    void address;
    this.ensureKey();
    throw new Error("Birdeye adapter placeholder: integration TODO.");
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
