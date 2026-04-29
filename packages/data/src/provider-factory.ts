import type { MarketDataProvider } from "./types";
import { DemoMarketDataAdapter } from "./adapters/demo-adapter";
import { DexScreenerMarketDataAdapter } from "./adapters/dexscreener-adapter";
import { BirdeyeMarketDataAdapter } from "./adapters/birdeye-adapter";
import { SolanaRpcMarketDataAdapter } from "./adapters/solana-rpc-adapter";

export interface ProviderFactoryInput {
  dexscreenerEnabled?: boolean;
  birdeyeApiKey?: string;
  solanaRpcUrl?: string;
  heliusApiKey?: string;
}

export function createMarketDataProvider(input: ProviderFactoryInput): MarketDataProvider {
  if (input.dexscreenerEnabled) {
    return new DexScreenerMarketDataAdapter();
  }

  if (input.birdeyeApiKey) {
    return new BirdeyeMarketDataAdapter(input.birdeyeApiKey);
  }

  if (input.solanaRpcUrl) {
    return new SolanaRpcMarketDataAdapter(input.solanaRpcUrl, input.heliusApiKey);
  }

  return new DemoMarketDataAdapter();
}

export async function safeLoadDataset(provider: MarketDataProvider, address: string) {
  try {
    return await provider.getTokenDataset(address);
  } catch {
    return new DemoMarketDataAdapter().getTokenDataset(address);
  }
}
