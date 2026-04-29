import type {
  CautionLevel,
  DevRiskInputs,
  HumanFlowInputs,
  ImpulseInputs,
  ScoreConfidence,
  ScoreLabel,
  ScoreResult
} from "@trenchflow/types";

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

function labelFromScore(score: number): ScoreLabel {
  if (score >= 85) return "Critical";
  if (score >= 70) return "High";
  if (score >= 55) return "Elevated";
  if (score >= 40) return "Moderate";
  if (score >= 20) return "Low";
  return "Very Low";
}

function confidenceFromVariance(values: number[]): ScoreConfidence {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  if (variance < 120) return "high";
  if (variance < 420) return "medium";
  return "low";
}

export function scoreHumanFlow(input: HumanFlowInputs): ScoreResult {
  const buyerPower = clamp(input.uniqueBuyers / 16 + input.buyerVelocity * 4.8);
  const decentralization = clamp(100 - input.topHolderConcentration * 1.7 - input.bundleConcentration * 1.5);
  const hygiene = clamp(100 - input.freshWalletRatio * 95 - input.botRepeatPattern * 140);
  const liquidity = clamp(input.liquidityStability * 100);
  const social = clamp(input.socialVelocity * 10.2);

  const score = clamp(
    buyerPower * 0.22 +
      decentralization * 0.22 +
      hygiene * 0.2 +
      liquidity * 0.2 +
      social * 0.16
  );

  const reasons = [
    `Unique buyer depth: ${input.uniqueBuyers} wallets with ${input.buyerVelocity.toFixed(2)} buyers/min.`,
    `Liquidity stability measured at ${(input.liquidityStability * 100).toFixed(0)}%.`,
    `Top holder concentration is ${input.topHolderConcentration.toFixed(1)}%.`,
    `Bundle concentration is ${input.bundleConcentration.toFixed(1)}%.`
  ];

  const warnings: string[] = [];
  if (input.freshWalletRatio > 0.4) warnings.push("Fresh wallet swarm is elevated.");
  if (input.botRepeatPattern > 0.24) warnings.push("Repeated wallet cadence looks bot-like.");
  if (input.topHolderConcentration > 32) warnings.push("Top holders can move price aggressively.");

  return {
    score: Math.round(score),
    label: labelFromScore(score),
    confidence: confidenceFromVariance([
      buyerPower,
      decentralization,
      hygiene,
      liquidity,
      social
    ]),
    reasons,
    warnings
  };
}

export function scoreDevRisk(input: DevRiskInputs): ScoreResult {
  const launchRisk = clamp(input.previousLaunches * 7.5);
  const rugRisk = clamp(input.rugLikeHistory * 100);
  const linkageRisk = clamp(input.linkedFundingWallets * 11);
  const concentrationRisk = clamp(input.earlySupplyConcentration * 100);
  const liquidityBehaviorRisk = clamp(input.liquidityRemovalBehavior * 100);
  const deployerPatternRisk = clamp(input.repeatedDeployerPattern * 100);

  const score = clamp(
    launchRisk * 0.12 +
      rugRisk * 0.26 +
      linkageRisk * 0.14 +
      concentrationRisk * 0.2 +
      liquidityBehaviorRisk * 0.18 +
      deployerPatternRisk * 0.1
  );

  const warnings: string[] = [];
  if (input.rugLikeHistory > 0.35) warnings.push("Historical rug-like exits detected.");
  if (input.earlySupplyConcentration > 0.45) warnings.push("Early supply concentration is high.");
  if (input.liquidityRemovalBehavior > 0.35) warnings.push("Liquidity pull behavior appears in prior launches.");

  return {
    score: Math.round(score),
    label: labelFromScore(score),
    confidence: confidenceFromVariance([
      launchRisk,
      rugRisk,
      linkageRisk,
      concentrationRisk,
      liquidityBehaviorRisk,
      deployerPatternRisk
    ]),
    reasons: [
      `${input.previousLaunches} previous launches tied to this deployer cluster.`,
      `Linked funding wallets: ${input.linkedFundingWallets}.`,
      `Early supply concentration: ${(input.earlySupplyConcentration * 100).toFixed(0)}%.`,
      `Liquidity removal behavior score: ${(input.liquidityRemovalBehavior * 100).toFixed(0)}.`
    ],
    warnings
  };
}

export function scoreImpulse(input: ImpulseInputs): ScoreResult {
  const score = clamp(
    clamp(input.buyVelocity * 8.8) * 0.2 +
      clamp(input.volumeAcceleration * 100) * 0.21 +
      clamp(input.smartWalletEntries * 10.5) * 0.18 +
      clamp(input.retracementStrength * 100) * 0.13 +
      clamp(100 - input.sellPressure * 100) * 0.14 +
      clamp(input.liquidityDepth * 100) * 0.07 +
      clamp(input.socialAcceleration * 100) * 0.07
  );

  const warnings: string[] = [];
  if (input.sellPressure > 0.45) warnings.push("Sell pressure is accelerating.");
  if (input.liquidityDepth < 0.25) warnings.push("Liquidity depth is thin for market orders.");

  return {
    score: Math.round(score),
    label: labelFromScore(score),
    confidence: confidenceFromVariance([
      input.buyVelocity,
      input.volumeAcceleration * 100,
      input.smartWalletEntries,
      input.retracementStrength * 100,
      input.sellPressure * 100,
      input.liquidityDepth * 100,
      input.socialAcceleration * 100
    ]),
    reasons: [
      `Buy velocity: ${input.buyVelocity.toFixed(2)} tx/sec equivalent.`,
      `Volume acceleration: ${(input.volumeAcceleration * 100).toFixed(0)}%.`,
      `Smart wallet entries: ${input.smartWalletEntries}.`,
      `Retracement strength: ${(input.retracementStrength * 100).toFixed(0)}%.`
    ],
    warnings
  };
}

export function deriveCautionLevel(humanFlowScore: number, devRiskScore: number, impulseScore: number): {
  level: CautionLevel;
  recommendation: string;
} {
  const cautionIndex = clamp(devRiskScore * 0.52 + (100 - humanFlowScore) * 0.34 + (100 - impulseScore) * 0.14);

  if (cautionIndex >= 78) {
    return {
      level: "Extreme",
      recommendation: "Stand down or use paper mode only. Risk stack is hostile."
    };
  }

  if (cautionIndex >= 58) {
    return {
      level: "High",
      recommendation: "Trade small, tighten slippage, and inspect every instruction."
    };
  }

  if (cautionIndex >= 36) {
    return {
      level: "Guarded",
      recommendation: "Reasonable setup, but confirm route and fee receivers before signing."
    };
  }

  return {
    level: "Low",
    recommendation: "No severe red flags in current sample. Keep standard risk controls on."
  };
}
