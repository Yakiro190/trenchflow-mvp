import { createMarketDataProvider, safeLoadDataset } from "@trenchflow/data";
import { buildLiveTokenAnalysisPlaceholder, buildTokenAnalysis } from "@trenchflow/shared";
import type { TokenAnalysisReport } from "@trenchflow/types";
import type { AppEnv } from "../config/env.js";

export async function analyzeTokenAddress(address: string, env: AppEnv): Promise<TokenAnalysisReport> {
  const provider = createMarketDataProvider({
    dexscreenerEnabled: env.DEXSCREENER_ENABLED,
    birdeyeApiKey: env.BIRDEYE_API_KEY,
    solanaRpcUrl: env.SOLANA_RPC_URL,
    heliusApiKey: env.HELIUS_API_KEY ?? env.SHYFT_API_KEY
  });

  const dataset = await safeLoadDataset(provider, address);
  const report = buildTokenAnalysis(dataset);

  if (dataset.meta.source === "unknown") {
    return buildLiveTokenAnalysisPlaceholder(address, dataset.meta);
  }

  return report;
}
