import type { TokenMarketDataset } from "@trenchflow/types";
import { buildMeta, type MarketDataProvider } from "../types";

export class SolanaRpcMarketDataAdapter implements MarketDataProvider {
  readonly name = "solana-rpc" as const;

  constructor(
    private readonly rpcUrl?: string,
    private readonly heliusApiKey?: string
  ) {}

  private ensureConfig() {
    if (!this.rpcUrl) {
      throw new Error("Solana RPC adapter is not configured. Missing SOLANA_RPC_URL.");
    }
  }

  async getMeta() {
    return buildMeta({ source: "solana-rpc", demo: false, confidence: "low" });
  }

  async getTokenDataset(address: string): Promise<TokenMarketDataset> {
    void address;
    this.ensureConfig();

    if (!this.heliusApiKey) {
      throw new Error("Solana RPC adapter placeholder requires HELIUS_API_KEY/SHYFT_API_KEY in production.");
    }

    throw new Error("Solana RPC adapter placeholder: integration TODO.");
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
