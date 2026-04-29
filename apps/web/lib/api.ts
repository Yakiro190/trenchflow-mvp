import { buildDemoDevTrace, buildDemoTokenAnalysis } from "@trenchflow/shared";
import { decodeSerializedTransaction, validateSolanaAddress } from "@trenchflow/solana";
import type {
  DecodedTransactionReport,
  DevTraceReport,
  TokenAnalysisReport,
  WalletRadarRow,
  WatchlistItem
} from "@trenchflow/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4001";

export async function analyzeToken(
  address: string
): Promise<{ report: TokenAnalysisReport; demo: boolean; source: "api" | "local-fallback" }> {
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
    const report = await buildDemoTokenAnalysis(address);
    return {
      report,
      demo: true,
      source: "local-fallback"
    };
  }
}

export async function loadWalletRadar(): Promise<{ rows: WalletRadarRow[]; demo: boolean }> {
  const response = await fetch(`${API_BASE}/api/wallet/8Ugbq1gQz5MWj9H3uDL8EjxNQbAh9Y9mMRe7R4knSL6c`, {
    cache: "no-store"
  });
  if (!response.ok) {
    return {
      rows: [],
      demo: true
    };
  }

  const json = (await response.json()) as { data: { rows: WalletRadarRow[] }; demo: boolean };
  return {
    rows: json.data.rows,
    demo: json.demo
  };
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
    const report = buildDemoDevTrace(wallet);
    return { report, demo: true };
  }
}

export async function decodeTransaction(payload: {
  serialized?: string;
  transactionJson?: Record<string, unknown>;
  routeHint?: string;
  expectedRoute?: string;
  slippageBps?: number;
}): Promise<DecodedTransactionReport> {
  try {
    const response = await fetch(`${API_BASE}/api/decode-transaction`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Decode failed (${response.status})`);
    }

    const json = (await response.json()) as { data: DecodedTransactionReport };
    return json.data;
  } catch {
    return decodeSerializedTransaction({
      transaction: payload.serialized ??
        payload.transactionJson ?? {
          instructions: []
        },
      routeHint: payload.routeHint,
      expectedRoute: payload.expectedRoute,
      slippageBps: payload.slippageBps,
      maxSlippageBps: 300,
      meta: { source: "demo", demo: true, confidence: "low" }
    });
  }
}

export async function decodeDemoTransaction(): Promise<DecodedTransactionReport> {
  return decodeTransaction({
    transactionJson: {
      instructions: [
        {
          programId: "ComputeBudget111111111111111111111111111111",
          data: "3Bxs4wA2vG7",
          accounts: []
        },
        {
          programId: "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QVQyXUe8",
          data: "3M6wzY",
          accounts: [
            {
              pubkey: "So11111111111111111111111111111111111111112",
              isSigner: false,
              isWritable: false
            }
          ]
        }
      ]
    },
    routeHint: "jupiter",
    expectedRoute: "jupiter",
    slippageBps: 100
  });
}

export async function createWatchlistItem(item: Omit<WatchlistItem, "id" | "createdAt" | "updatedAt">) {
  const response = await fetch(`${API_BASE}/api/watchlist`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(item)
  });

  if (!response.ok) {
    throw new Error("Failed to create watchlist item.");
  }

  const json = (await response.json()) as { data: WatchlistItem };
  return json.data;
}
