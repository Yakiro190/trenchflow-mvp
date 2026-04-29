import { deriveCautionLevel, scoreDevRisk, scoreHumanFlow, scoreImpulse } from "@trenchflow/scoring";
import { buildDemoDevTrace, buildDemoTokenAnalysisBase, DEMO_WALLET_RADAR } from "@trenchflow/shared";
import { decodeTransactionInstructions, validateSolanaAddress } from "@trenchflow/solana";
import type { DecodedTransactionReport, DevTraceReport, TokenAnalysisReport } from "@trenchflow/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4001";

function seed(address: string, shift = 0): number {
  const source = address.slice(shift, shift + 6);
  const value = [...source].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (value % 1000) / 1000;
}

function localAnalyze(address: string): TokenAnalysisReport {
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
    previousLaunches: Math.round(1 + seed(address, 1) * 8),
    rugLikeHistory: Number(seed(address, 3).toFixed(2)),
    linkedFundingWallets: Math.round(1 + seed(address, 4) * 5),
    earlySupplyConcentration: Number(seed(address, 6).toFixed(2)),
    liquidityRemovalBehavior: Number(seed(address, 8).toFixed(2)),
    repeatedDeployerPattern: Number(seed(address, 10).toFixed(2))
  });

  const impulse = scoreImpulse({
    buyVelocity: Number((base.metrics.buyerVelocity / 2).toFixed(2)),
    volumeAcceleration: Number(seed(address, 11).toFixed(2)),
    smartWalletEntries: Math.round(1 + base.metrics.smartWalletOverlap * 10),
    retracementStrength: Number(seed(address, 13).toFixed(2)),
    sellPressure: Number(seed(address, 14).toFixed(2)),
    liquidityDepth: Number((base.metrics.liquidityStability * 0.93).toFixed(2)),
    socialAcceleration: Number(seed(address, 16).toFixed(2))
  });

  return {
    ...base,
    humanFlow,
    devRisk,
    impulse,
    caution: deriveCautionLevel(humanFlow.score, devRisk.score, impulse.score)
  };
}

export async function analyzeToken(address: string): Promise<{ report: TokenAnalysisReport; demo: boolean; source: "api" | "local" }> {
  const validation = validateSolanaAddress(address);
  if (!validation.valid) {
    throw new Error(validation.reason ?? "Invalid Solana address");
  }

  try {
    const response = await fetch(`${API_BASE}/api/analyze-token?address=${encodeURIComponent(address)}`, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`API analyze-token failed with ${response.status}`);
    }

    const json = (await response.json()) as { data: TokenAnalysisReport; demo: boolean };
    return {
      report: json.data,
      demo: json.demo,
      source: "api"
    };
  } catch {
    return {
      report: localAnalyze(address),
      demo: true,
      source: "local"
    };
  }
}

export async function loadWalletRadar() {
  try {
    const candidate = DEMO_WALLET_RADAR[0]?.wallet;
    if (!candidate) throw new Error("No wallet fixture.");
    const response = await fetch(`${API_BASE}/api/wallet/${candidate}`, { cache: "no-store" });
    if (!response.ok) throw new Error("API failed");
    const json = (await response.json()) as { data: { rows: typeof DEMO_WALLET_RADAR }; demo: boolean };
    return { rows: json.data.rows, demo: json.demo };
  } catch {
    return { rows: DEMO_WALLET_RADAR, demo: true };
  }
}

export async function loadDevTrace(wallet: string): Promise<{ report: DevTraceReport; demo: boolean }> {
  const validation = validateSolanaAddress(wallet);
  if (!validation.valid) {
    throw new Error(validation.reason ?? "Invalid wallet");
  }

  try {
    const response = await fetch(`${API_BASE}/api/devtrace/${wallet}`, { cache: "no-store" });
    if (!response.ok) throw new Error("API failed");
    const json = (await response.json()) as { data: DevTraceReport; demo: boolean };
    return { report: json.data, demo: json.demo };
  } catch {
    return { report: buildDemoDevTrace(wallet), demo: true };
  }
}

export async function decodeDemoTransaction(): Promise<DecodedTransactionReport> {
  try {
    const response = await fetch(`${API_BASE}/api/decode-transaction`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        routeHint: "jupiter",
        expectedRoute: "jupiter",
        instructions: [
          {
            programId: "ComputeBudget111111111111111111111111111111",
            name: "SetComputeUnitPrice",
            summary: "Sets priority fee for faster inclusion.",
            explained: true
          },
          {
            programId: "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QVQyXUe8",
            name: "Route",
            summary: "Swaps SOL to target token through quoted route.",
            explained: true
          }
        ]
      })
    });

    if (!response.ok) throw new Error("decode endpoint failed");
    const json = (await response.json()) as { data: DecodedTransactionReport };
    return json.data;
  } catch {
    return decodeTransactionInstructions({
      routeHint: "jupiter",
      expectedRoute: "jupiter",
      instructions: [
        {
          programId: "ComputeBudget111111111111111111111111111111",
          name: "SetComputeUnitPrice",
          summary: "Sets compute budget priority fee.",
          explained: true
        },
        {
          programId: "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QVQyXUe8",
          name: "Route",
          summary: "Swap instruction using selected route.",
          explained: true
        }
      ]
    });
  }
}
