import { PublicKey } from "@solana/web3.js";
import type {
  DecodedInstruction,
  DecodedTransactionReport,
  TransactionSafetyFinding
} from "@trenchflow/types";

export const SOLANA_BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function validateSolanaAddress(address: string): { valid: boolean; reason?: string } {
  const value = address.trim();
  if (!SOLANA_BASE58_REGEX.test(value)) {
    return { valid: false, reason: "Address must be base58 and 32-44 chars." };
  }

  try {
    // PublicKey constructor validates checksum and byte length.
    new PublicKey(value);
    return { valid: true };
  } catch {
    return { valid: false, reason: "Invalid Solana public key." };
  }
}

export interface RawInstructionInput {
  programId: string;
  name?: string;
  summary?: string;
  explained?: boolean;
  params?: Record<string, unknown>;
}

export interface DecodeTransactionInput {
  routeHint?: string;
  expectedRoute?: string;
  networkFeeLamports?: number;
  priorityFeeLamports?: number;
  platformFeeLamports?: number;
  platformFeeReceiver?: string;
  instructions: RawInstructionInput[];
}

export function decodeTransactionInstructions(input: DecodeTransactionInput): DecodedTransactionReport {
  const instructions: DecodedInstruction[] = input.instructions.map((inst, index) => {
    const explained = inst.explained ?? Boolean(inst.name && inst.summary);
    return {
      index,
      programId: inst.programId,
      name: inst.name ?? "Unknown Instruction",
      summary: inst.summary ?? "No summary was provided for this instruction.",
      explained,
      warnings: explained ? [] : ["Instruction is not fully explained."]
    };
  });

  const findings = transactionSafetyCheck({
    instructions,
    platformFeeReceiver: input.platformFeeReceiver,
    routeHint: input.routeHint,
    expectedRoute: input.expectedRoute
  });

  const networkFeeLamports = input.networkFeeLamports ?? 5000;
  const priorityFeeLamports = input.priorityFeeLamports ?? 0;
  const platformFeeLamports = input.platformFeeLamports ?? 0;

  return {
    demo: true,
    routeHint: input.routeHint,
    expectedRoute: input.expectedRoute,
    instructions,
    fees: {
      networkFeeLamports,
      priorityFeeLamports,
      platformFeeLamports,
      platformFeeReceiver: input.platformFeeReceiver,
      totalLamports: networkFeeLamports + priorityFeeLamports + platformFeeLamports
    },
    findings,
    safeToSign: !findings.some((item) => item.severity === "critical")
  };
}

export function simulateTransactionPlaceholder(address: string) {
  return {
    demo: true,
    address,
    status: "simulated",
    expectedOutAmount: "1234.12",
    expectedOutSymbol: "TRNCH",
    priceImpactPercent: 1.4,
    computeUnitsEstimate: 128_000,
    warnings: ["Simulation placeholder: connect RPC + quote adapter for production results."]
  };
}

export interface SwapQuoteRequest {
  fromMint: string;
  toMint: string;
  amount: number;
  slippageBps: number;
  wallet?: string;
}

export interface SwapQuoteResult {
  provider: "jupiter" | "raydium" | "pumpfun";
  route: string;
  inAmount: number;
  outAmount: number;
  priceImpactPct: number;
  fees: {
    networkLamports: number;
    platformLamports: number;
  };
  raw?: Record<string, unknown>;
  demo: boolean;
}

export interface SwapQuoteAdapter {
  name: "jupiter" | "raydium" | "pumpfun";
  getQuote(request: SwapQuoteRequest): Promise<SwapQuoteResult>;
}

export interface JupiterAdapter extends SwapQuoteAdapter {
  name: "jupiter";
}

export interface RaydiumAdapter extends SwapQuoteAdapter {
  name: "raydium";
}

export interface PumpFunAdapter extends SwapQuoteAdapter {
  name: "pumpfun";
}

function buildDemoQuote(provider: SwapQuoteResult["provider"], request: SwapQuoteRequest): SwapQuoteResult {
  const spread = provider === "jupiter" ? 0.993 : provider === "raydium" ? 0.989 : 0.986;
  return {
    provider,
    route: `${provider.toUpperCase()}:${request.fromMint.slice(0, 4)}→${request.toMint.slice(0, 4)}`,
    inAmount: request.amount,
    outAmount: Number((request.amount * spread).toFixed(6)),
    priceImpactPct: Number((1 - spread).toFixed(4)),
    fees: {
      networkLamports: 5000,
      platformLamports: 0
    },
    demo: true
  };
}

export function buildSwapQuoteAdapter(kind: "jupiter" | "raydium" | "pumpfun"): SwapQuoteAdapter {
  return {
    name: kind,
    async getQuote(request: SwapQuoteRequest): Promise<SwapQuoteResult> {
      // TODO: Replace with live integration when API keys / RPC are configured.
      return buildDemoQuote(kind, request);
    }
  };
}

export const priorityFeeConfig = [
  { label: "Eco", microLamports: 1000 },
  { label: "Standard", microLamports: 5000 },
  { label: "Turbo", microLamports: 15000 },
  { label: "Warp", microLamports: 30000 }
] as const;

export const slippageConfig = [
  { label: "0.5%", bps: 50 },
  { label: "1%", bps: 100 },
  { label: "2%", bps: 200 },
  { label: "5%", bps: 500 }
] as const;

const SAFE_PROGRAM_ALLOWLIST = new Set([
  "11111111111111111111111111111111", // System Program
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", // SPL token
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", // Associated token
  "ComputeBudget111111111111111111111111111111", // Compute budget
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QVQyXUe8" // Jupiter v6
]);

export interface TransactionSafetyCheckInput {
  instructions: DecodedInstruction[];
  routeHint?: string;
  expectedRoute?: string;
  platformFeeReceiver?: string;
}

export function transactionSafetyCheck(input: TransactionSafetyCheckInput): TransactionSafetyFinding[] {
  const findings: TransactionSafetyFinding[] = [];

  const unknownPrograms = input.instructions.filter((inst) => !SAFE_PROGRAM_ALLOWLIST.has(inst.programId));
  for (const item of unknownPrograms) {
    findings.push({
      type: "unknown_program",
      severity: "warning",
      message: `Instruction #${item.index} uses non-allowlisted program ${item.programId}.`
    });
  }

  const transferInst = input.instructions.find((inst) => {
    const summary = inst.summary.toLowerCase();
    return summary.includes("transfer") && summary.includes("sol") && !summary.includes("swap");
  });

  if (transferInst) {
    findings.push({
      type: "extra_sol_transfer",
      severity: "critical",
      message: "Detected SOL transfer outside expected swap path."
    });
  }

  const unexpectedAta = input.instructions.find((inst) => inst.summary.toLowerCase().includes("create associated token account"));
  if (unexpectedAta) {
    findings.push({
      type: "unexpected_token_account",
      severity: "warning",
      message: "Transaction creates a token account. Confirm this is expected for your wallet."
    });
  }

  if (input.platformFeeReceiver && !SOLANA_BASE58_REGEX.test(input.platformFeeReceiver)) {
    findings.push({
      type: "suspicious_fee_receiver",
      severity: "critical",
      message: "Fee receiver is malformed."
    });
  }

  const unexplained = input.instructions.filter((inst) => !inst.explained);
  if (unexplained.length > 1) {
    findings.push({
      type: "unexplained_instruction",
      severity: "critical",
      message: `${unexplained.length} instructions are not explained.`
    });
  }

  if (input.routeHint && input.expectedRoute && input.routeHint !== input.expectedRoute) {
    findings.push({
      type: "route_mismatch",
      severity: "critical",
      message: `Decoded route (${input.routeHint}) does not match UI route (${input.expectedRoute}).`
    });
  }

  return findings;
}
