import { deriveCautionLevel, scoreDevRisk, scoreHumanFlow, scoreImpulse } from "@trenchflow/scoring";
import type {
  CautionSummary,
  RiskExplanation,
  ScoreResult,
  SourceMeta,
  TokenAnalysisReport,
  TokenMarketDataset
} from "@trenchflow/types";
import { DemoMarketDataAdapter } from "@trenchflow/data";

function toFixed(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

function mapDatasetToScores(dataset: TokenMarketDataset) {
  const buyerVelocity = toFixed(dataset.trades.buyCount5m / 5, 2);
  const uniqueBuyers = Math.max(0, Math.round(dataset.holders.uniqueHolders * 0.07));

  const humanFlow = scoreHumanFlow({
    uniqueBuyers,
    buyerVelocity,
    topHolderConcentration: dataset.holders.top10Concentration,
    bundleConcentration: dataset.trades.bundleConcentration,
    freshWalletRatio: dataset.holders.freshWalletRatio,
    botRepeatPattern: dataset.trades.botRepeatPattern,
    liquidityStability: dataset.liquidity.liquidityStability,
    socialVelocity: dataset.social.socialVelocity
  });

  const devRisk = scoreDevRisk({
    previousLaunches: dataset.dev.previousLaunches,
    rugLikeHistory: dataset.dev.rugLikeHistory,
    linkedFundingWallets: dataset.dev.linkedFundingWallets,
    earlySupplyConcentration: dataset.dev.earlySupplyConcentration,
    liquidityRemovalBehavior: dataset.dev.liquidityRemovalBehavior,
    repeatedDeployerPattern: dataset.dev.repeatedDeployerPattern
  });

  const buyPressure = dataset.trades.buyCount5m + dataset.trades.sellCount5m;

  const impulse = scoreImpulse({
    buyVelocity: buyerVelocity,
    volumeAcceleration: Math.min(
      1,
      dataset.overview.volume24hUsd > 0
        ? dataset.trades.buyVolume5mUsd / Math.max(1, dataset.overview.volume24hUsd * 0.1)
        : 0
    ),
    smartWalletEntries: Math.round(dataset.holders.smartWalletOverlap * 12),
    retracementStrength: Math.min(1, Math.abs(dataset.overview.priceChange1hPct) / 25),
    sellPressure: buyPressure > 0 ? toFixed(dataset.trades.sellCount5m / buyPressure, 2) : 0,
    liquidityDepth: Math.min(1, dataset.liquidity.liquidityUsd / 1_500_000),
    socialAcceleration: dataset.social.socialAcceleration
  });

  return { humanFlow, devRisk, impulse, buyerVelocity, uniqueBuyers };
}

export function buildCautionSummary(params: {
  humanFlow: ScoreResult;
  devRisk: ScoreResult;
  impulse: ScoreResult;
  blockers?: string[];
}): CautionSummary {
  const derived = deriveCautionLevel(params.humanFlow.score, params.devRisk.score, params.impulse.score);
  const blockers = params.blockers?.filter(Boolean) ?? [];

  if (params.devRisk.score >= 82) {
    blockers.push("DevRisk score is critical.");
  }

  if (params.humanFlow.score <= 20) {
    blockers.push("HumanFlow score is very weak.");
  }

  return {
    level: derived.level,
    recommendation: derived.recommendation,
    blockers
  };
}

export function deriveRiskExplanations(params: {
  humanFlow: ScoreResult;
  devRisk: ScoreResult;
  impulse: ScoreResult;
  dataset: TokenMarketDataset;
}): {
  humanFlow: RiskExplanation;
  devRisk: RiskExplanation;
  impulse: RiskExplanation;
} {
  return {
    humanFlow: {
      title: "HumanFlow",
      summary: "Flow quality signal based on buyers, concentration, liquidity, and social velocity.",
      details: [
        ...params.humanFlow.reasons,
        `Top10 holders at ${params.dataset.holders.top10Concentration.toFixed(2)}%.`,
        `Fresh wallet ratio at ${(params.dataset.holders.freshWalletRatio * 100).toFixed(1)}%.`
      ]
    },
    devRisk: {
      title: "DevRisk",
      summary: "Deployer behavior risk from launch history, funding links, and supply concentration.",
      details: [...params.devRisk.reasons, `Linked funding wallets: ${params.dataset.dev.linkedFundingWallets}.`]
    },
    impulse: {
      title: "Impulse",
      summary: "Execution momentum signal from buy pressure, smart wallet overlap, and social acceleration.",
      details: [
        ...params.impulse.reasons,
        `Social acceleration: ${params.dataset.social.socialAcceleration.toFixed(2)}.`
      ]
    }
  };
}

export function buildTokenAnalysis(dataset: TokenMarketDataset): TokenAnalysisReport {
  const { humanFlow, devRisk, impulse, buyerVelocity, uniqueBuyers } = mapDatasetToScores(dataset);

  const metrics = {
    uniqueBuyers,
    buyerVelocity,
    topHolderConcentration: dataset.holders.top10Concentration,
    bundleConcentration: dataset.trades.bundleConcentration,
    freshWalletRatio: dataset.holders.freshWalletRatio,
    botRepeatPattern: dataset.trades.botRepeatPattern,
    liquidityStability: dataset.liquidity.liquidityStability,
    liquidityUsd: dataset.liquidity.liquidityUsd,
    socialVelocity: dataset.social.socialVelocity,
    smartWalletOverlap: dataset.holders.smartWalletOverlap,
    freshWalletSwarmWarning: dataset.holders.freshWalletRatio > 0.42,
    holdersConcentrationTop10: dataset.holders.top10Concentration,
    devWallet: dataset.dev.devWallet
  };

  const caution = buildCautionSummary({
    humanFlow,
    devRisk,
    impulse,
    blockers: metrics.freshWalletSwarmWarning ? ["Fresh wallet swarm warning triggered."] : []
  });

  const explanations = deriveRiskExplanations({ humanFlow, devRisk, impulse, dataset });

  return {
    meta: dataset.meta,
    address: dataset.overview.address,
    tokenName: dataset.overview.name,
    tokenSymbol: dataset.overview.symbol,
    lastUpdatedAt: dataset.meta.fetchedAt,
    marketCapUsd: dataset.overview.marketCapUsd,
    priceUsd: dataset.overview.priceUsd,
    volume24hUsd: dataset.overview.volume24hUsd,
    metrics,
    humanFlow,
    devRisk,
    impulse,
    caution,
    explanations
  };
}

export async function buildDemoTokenAnalysis(address: string): Promise<TokenAnalysisReport> {
  const adapter = new DemoMarketDataAdapter();
  const dataset = await adapter.getTokenDataset(address);
  return buildTokenAnalysis(dataset);
}

export function buildLiveTokenAnalysisPlaceholder(address: string, meta?: Partial<SourceMeta>): TokenAnalysisReport {
  const now = new Date().toISOString();

  return {
    meta: {
      source: meta?.source ?? "unknown",
      demo: meta?.demo ?? false,
      fetchedAt: meta?.fetchedAt ?? now,
      confidence: meta?.confidence ?? "low",
      stale: meta?.stale ?? true
    },
    address,
    tokenName: "Unknown token",
    tokenSymbol: "UNKNOWN",
    lastUpdatedAt: now,
    marketCapUsd: 0,
    priceUsd: 0,
    volume24hUsd: 0,
    metrics: {
      uniqueBuyers: 0,
      buyerVelocity: 0,
      topHolderConcentration: 0,
      bundleConcentration: 0,
      freshWalletRatio: 0,
      botRepeatPattern: 0,
      liquidityStability: 0,
      liquidityUsd: 0,
      socialVelocity: 0,
      smartWalletOverlap: 0,
      freshWalletSwarmWarning: false,
      holdersConcentrationTop10: 0,
      devWallet: `${address.slice(0, 4)}...${address.slice(-4)}`
    },
    humanFlow: {
      score: 0,
      label: "Very Low",
      confidence: "low",
      reasons: ["No live data."],
      warnings: ["Needs manual verification."]
    },
    devRisk: {
      score: 100,
      label: "Critical",
      confidence: "low",
      reasons: ["No live data."],
      warnings: ["Unable to verify deployer risk."]
    },
    impulse: {
      score: 0,
      label: "Very Low",
      confidence: "low",
      reasons: ["No live data."],
      warnings: ["Execution momentum unavailable."]
    },
    caution: {
      level: "Extreme",
      recommendation: "Insufficient live data. Use simulation only.",
      blockers: ["No validated market dataset available."]
    },
    explanations: {
      humanFlow: { title: "HumanFlow", summary: "No live data", details: ["Live data fetch failed."] },
      devRisk: { title: "DevRisk", summary: "No live data", details: ["Live data fetch failed."] },
      impulse: { title: "Impulse", summary: "No live data", details: ["Live data fetch failed."] }
    }
  };
}
