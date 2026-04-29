import { deriveCautionLevel, scoreDevRisk, scoreHumanFlow, scoreImpulse } from "@trenchflow/scoring";
import { buildDemoTokenAnalysisBase } from "@trenchflow/shared";
import type { TokenAnalysisReport } from "@trenchflow/types";

function numFromAddress(address: string, shift = 0) {
  const source = address.slice(shift, shift + 6);
  const total = [...source].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (total % 1000) / 1000;
}

export function buildTokenAnalysis(address: string): TokenAnalysisReport {
  const base = buildDemoTokenAnalysisBase(address);

  const humanFlow = scoreHumanFlow({
    uniqueBuyers: base.metrics.uniqueBuyers,
    buyerVelocity: base.metrics.buyerVelocity,
    topHolderConcentration: base.metrics.topHolderConcentration,
    bundleConcentration: base.metrics.bundleConcentration,
    freshWalletRatio: base.metrics.freshWalletRatio,
    botRepeatPattern: base.metrics.botRepeatPattern,
    liquidityStability: base.metrics.liquidityStability,
    socialVelocity: base.metrics.socialVelocity
  });

  const devRisk = scoreDevRisk({
    previousLaunches: Math.round(1 + numFromAddress(address, 1) * 8),
    rugLikeHistory: Number(numFromAddress(address, 3).toFixed(2)),
    linkedFundingWallets: Math.round(1 + numFromAddress(address, 4) * 5),
    earlySupplyConcentration: Number(numFromAddress(address, 6).toFixed(2)),
    liquidityRemovalBehavior: Number(numFromAddress(address, 8).toFixed(2)),
    repeatedDeployerPattern: Number(numFromAddress(address, 10).toFixed(2))
  });

  const impulse = scoreImpulse({
    buyVelocity: Number((base.metrics.buyerVelocity / 2.1).toFixed(2)),
    volumeAcceleration: Number(numFromAddress(address, 11).toFixed(2)),
    smartWalletEntries: Math.round(1 + base.metrics.smartWalletOverlap * 12),
    retracementStrength: Number(numFromAddress(address, 12).toFixed(2)),
    sellPressure: Number(numFromAddress(address, 14).toFixed(2)),
    liquidityDepth: Number((base.metrics.liquidityStability * 0.9).toFixed(2)),
    socialAcceleration: Number(numFromAddress(address, 15).toFixed(2))
  });

  return {
    ...base,
    humanFlow,
    devRisk,
    impulse,
    caution: deriveCautionLevel(humanFlow.score, devRisk.score, impulse.score)
  };
}
