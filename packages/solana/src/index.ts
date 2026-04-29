import bs58 from "bs58";
import {
  PublicKey,
  SystemInstruction,
  Transaction,
  type TransactionInstruction,
  VersionedTransaction
} from "@solana/web3.js";
import type {
  DecodedInstruction,
  DecodedInstructionAccount,
  DecodedTransactionReport,
  SourceMeta,
  TransactionSafetyFinding
} from "@trenchflow/types";

export const SOLANA_BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const PROGRAM_IDS = {
  system: "11111111111111111111111111111111",
  token: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  associatedToken: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
  computeBudget: "ComputeBudget111111111111111111111111111111",
  jupiterV6: "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QVQyXUe8"
} as const;

const SAFE_PROGRAM_ALLOWLIST: Set<string> = new Set(Object.values(PROGRAM_IDS));

function buildMeta(input?: Partial<SourceMeta>): SourceMeta {
  return {
    source: input?.source ?? "demo",
    demo: input?.demo ?? true,
    fetchedAt: input?.fetchedAt ?? new Date().toISOString(),
    confidence: input?.confidence ?? "medium",
    stale: input?.stale ?? false
  };
}

export function validateSolanaAddress(address: string): { valid: boolean; reason?: string } {
  const value = address.trim();
  if (!SOLANA_BASE58_REGEX.test(value)) {
    return { valid: false, reason: "Address must be base58 and 32-44 chars." };
  }

  try {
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
  accounts?: DecodedInstructionAccount[];
}

export interface DecodeTransactionInput {
  routeHint?: string;
  expectedRoute?: string;
  networkFeeLamports?: number;
  priorityFeeLamports?: number;
  platformFeeLamports?: number;
  platformFeeReceiver?: string;
  slippageBps?: number;
  maxSlippageBps?: number;
  maxPriorityFeeLamports?: number;
  instructions: RawInstructionInput[];
}

export interface DecodeSerializedTransactionInput {
  transaction: string | Record<string, unknown>;
  routeHint?: string;
  expectedRoute?: string;
  expectedPlatformFeeReceiver?: string;
  slippageBps?: number;
  maxSlippageBps?: number;
  maxPriorityFeeLamports?: number;
  meta?: Partial<SourceMeta>;
}

interface ParsedInstruction {
  programId: string;
  data: Uint8Array;
  accounts: DecodedInstructionAccount[];
}

interface ParsedTransaction {
  messageVersion: "legacy" | "v0" | "unknown";
  accountKeys: string[];
  writableAccounts: string[];
  signerAccounts: string[];
  instructions: ParsedInstruction[];
}

function numberFromU64Le(data: Uint8Array): number {
  if (data.length < 8) return 0;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const low = view.getUint32(0, true);
  const high = view.getUint32(4, true);
  return high * 2 ** 32 + low;
}

function describeInstruction(
  inst: ParsedInstruction,
  index: number
): {
  decoded: DecodedInstruction;
  solTransfer?: { from: string; to: string; lamports: number };
  priorityFeeLamports?: number;
} {
  const base = {
    index,
    programId: inst.programId,
    rawData: bs58.encode(inst.data),
    accounts: inst.accounts
  };

  if (inst.programId === PROGRAM_IDS.computeBudget) {
    const opcode = inst.data[0] ?? 0;

    if (opcode === 3 && inst.data.length >= 9) {
      const microLamports = numberFromU64Le(inst.data.slice(1, 9));
      return {
        decoded: {
          ...base,
          name: "SetComputeUnitPrice",
          summary: `Sets priority fee to ${microLamports} micro-lamports/CU.`,
          explained: true
        },
        priorityFeeLamports: Math.round(microLamports / 1_000_000)
      };
    }

    if (opcode === 2 && inst.data.length >= 5) {
      const limit = new DataView(inst.data.buffer, inst.data.byteOffset + 1, 4).getUint32(0, true);
      return {
        decoded: {
          ...base,
          name: "SetComputeUnitLimit",
          summary: `Sets compute unit limit to ${limit}.`,
          explained: true
        }
      };
    }

    return {
      decoded: {
        ...base,
        name: "ComputeBudgetInstruction",
        summary: "Compute budget instruction detected.",
        explained: true
      }
    };
  }

  if (inst.programId === PROGRAM_IDS.system) {
    try {
      const txInstruction = toLegacyInstruction(inst);
      const instructionType = SystemInstruction.decodeInstructionType(txInstruction);

      if (instructionType === "Transfer") {
        const transfer = SystemInstruction.decodeTransfer(txInstruction);
        return {
          decoded: {
            ...base,
            name: "SystemTransfer",
            summary: `Transfers ${transfer.lamports} lamports from ${transfer.fromPubkey.toBase58()} to ${transfer.toPubkey.toBase58()}.`,
            explained: true
          },
          solTransfer: {
            from: transfer.fromPubkey.toBase58(),
            to: transfer.toPubkey.toBase58(),
            lamports: Number(transfer.lamports)
          }
        };
      }

      return {
        decoded: {
          ...base,
          name: `System${instructionType}`,
          summary: `System program instruction: ${instructionType}.`,
          explained: true
        }
      };
    } catch {
      return {
        decoded: {
          ...base,
          name: "SystemInstruction",
          summary: "System instruction detected but not fully decoded.",
          explained: false,
          warnings: ["partially decoded"]
        }
      };
    }
  }

  if (inst.programId === PROGRAM_IDS.token) {
    const opcode = inst.data[0] ?? 255;

    if (opcode === 3 || opcode === 12) {
      return {
        decoded: {
          ...base,
          name: "TokenTransfer",
          summary: "SPL token transfer instruction detected.",
          explained: false,
          warnings: ["SPL token transfer parsed partially", "needs manual verification"]
        }
      };
    }

    return {
      decoded: {
        ...base,
        name: "SPLTokenInstruction",
        summary: "SPL Token instruction detected.",
        explained: false,
        warnings: ["partially decoded", "needs manual verification"]
      }
    };
  }

  if (inst.programId === PROGRAM_IDS.associatedToken) {
    return {
      decoded: {
        ...base,
        name: "CreateAssociatedTokenAccount",
        summary: "Creates associated token account.",
        explained: true
      }
    };
  }

  if (inst.programId === PROGRAM_IDS.jupiterV6) {
    return {
      decoded: {
        ...base,
        name: "JupiterRoute",
        summary: "Jupiter route instruction detected.",
        explained: false,
        warnings: ["partially decoded", "route specifics need manual verification"]
      }
    };
  }

  return {
    decoded: {
      ...base,
      name: "UnknownProgramInstruction",
      summary: `Unknown program ${inst.programId}.`,
      explained: false,
      warnings: ["unknown program", "needs manual verification"]
    }
  };
}

function toLegacyInstruction(inst: ParsedInstruction): TransactionInstruction {
  return {
    keys: inst.accounts.map((item) => ({
      pubkey: new PublicKey(item.pubkey),
      isSigner: item.isSigner,
      isWritable: item.isWritable
    })),
    programId: new PublicKey(inst.programId),
    data: Buffer.from(inst.data)
  } as TransactionInstruction;
}

function parseVersionedTransaction(value: string): ParsedTransaction {
  const bytes = Buffer.from(value, "base64");
  const transaction = VersionedTransaction.deserialize(bytes);
  const accountKeys = transaction.message.staticAccountKeys.map((item) => item.toBase58());

  const instructions = transaction.message.compiledInstructions.map((item) => {
    const programId = accountKeys[item.programIdIndex] ?? "Unknown";
    const accounts = item.accountKeyIndexes.map((index) => {
      const key = accountKeys[index] ?? "Unknown";
      return {
        pubkey: key,
        isSigner: transaction.message.isAccountSigner(index),
        isWritable: transaction.message.isAccountWritable(index)
      } satisfies DecodedInstructionAccount;
    });

    return {
      programId,
      data: item.data,
      accounts
    } satisfies ParsedInstruction;
  });

  const writableAccounts = accountKeys.filter((_, index) => transaction.message.isAccountWritable(index));
  const signerAccounts = accountKeys.filter((_, index) => transaction.message.isAccountSigner(index));

  return {
    messageVersion: transaction.version === 0 ? "v0" : "legacy",
    accountKeys,
    writableAccounts,
    signerAccounts,
    instructions
  };
}

function parseLegacyTransaction(value: string): ParsedTransaction {
  const decoded = bs58.decode(value);
  const transaction = Transaction.from(decoded);

  const accountSet = new Set<string>();
  for (const instruction of transaction.instructions) {
    for (const key of instruction.keys) {
      accountSet.add(key.pubkey.toBase58());
    }
    accountSet.add(instruction.programId.toBase58());
  }

  const instructions = transaction.instructions.map((instruction) => ({
    programId: instruction.programId.toBase58(),
    data: instruction.data,
    accounts: instruction.keys.map((item) => ({
      pubkey: item.pubkey.toBase58(),
      isSigner: item.isSigner,
      isWritable: item.isWritable
    }))
  }));

  const writableAccounts = Array.from(
    new Set(
      instructions.flatMap((item) =>
        item.accounts.filter((account) => account.isWritable).map((account) => account.pubkey)
      )
    )
  );

  const signerAccounts = Array.from(
    new Set(
      instructions.flatMap((item) =>
        item.accounts.filter((account) => account.isSigner).map((account) => account.pubkey)
      )
    )
  );

  return {
    messageVersion: "legacy",
    accountKeys: Array.from(accountSet),
    writableAccounts,
    signerAccounts,
    instructions
  };
}

function parseJsonTransaction(value: Record<string, unknown>): ParsedTransaction {
  const instructionsRaw = Array.isArray(value.instructions) ? value.instructions : [];

  const instructions = instructionsRaw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const programId = typeof record.programId === "string" ? record.programId : "Unknown";
      const accounts = Array.isArray(record.accounts)
        ? record.accounts
            .map((entry) => {
              if (!entry || typeof entry !== "object") return null;
              const account = entry as Record<string, unknown>;
              const pubkey = typeof account.pubkey === "string" ? account.pubkey : "Unknown";
              return {
                pubkey,
                isSigner: Boolean(account.isSigner),
                isWritable: Boolean(account.isWritable)
              } satisfies DecodedInstructionAccount;
            })
            .filter((entry): entry is DecodedInstructionAccount => Boolean(entry))
        : [];

      const rawData = typeof record.data === "string" ? record.data : "";

      return {
        programId,
        accounts,
        data: rawData ? bs58.decode(rawData) : new Uint8Array([])
      } satisfies ParsedInstruction;
    })
    .filter((entry): entry is ParsedInstruction => Boolean(entry));

  const accountKeys = Array.from(new Set(instructions.flatMap((item) => item.accounts.map((entry) => entry.pubkey))));

  return {
    messageVersion: "unknown",
    accountKeys,
    writableAccounts: accountKeys,
    signerAccounts: [],
    instructions
  };
}

function parseSerializedTransaction(input: string | Record<string, unknown>): ParsedTransaction {
  if (typeof input === "object") {
    return parseJsonTransaction(input);
  }

  const maybeJson = input.trim();
  if (maybeJson.startsWith("{")) {
    return parseJsonTransaction(JSON.parse(maybeJson) as Record<string, unknown>);
  }

  try {
    return parseVersionedTransaction(input);
  } catch {
    return parseLegacyTransaction(input);
  }
}

export function decodeSerializedTransaction(input: DecodeSerializedTransactionInput): DecodedTransactionReport {
  try {
    const parsed = parseSerializedTransaction(input.transaction);
    const solTransfers: Array<{ from: string; to: string; lamports: number }> = [];
    const splTokenTransfers: Array<{ mint: string; from: string; to: string; amountRaw: string }> = [];

    let priorityFeeLamports = 0;

    const instructions: DecodedInstruction[] = parsed.instructions.map((item, index) => {
      const described = describeInstruction(item, index);

      if (described.solTransfer) {
        solTransfers.push(described.solTransfer);
      }

      if (described.priorityFeeLamports) {
        priorityFeeLamports += described.priorityFeeLamports;
      }

      if (described.decoded.name === "TokenTransfer") {
        splTokenTransfers.push({
          mint: item.accounts[0]?.pubkey ?? "unknown",
          from: item.accounts[0]?.pubkey ?? "unknown",
          to: item.accounts[1]?.pubkey ?? "unknown",
          amountRaw: described.decoded.rawData ?? ""
        });
      }

      return described.decoded;
    });

    const findings = transactionSafetyCheck({
      instructions,
      solTransfers,
      routeHint: input.routeHint,
      expectedRoute: input.expectedRoute,
      platformFeeReceiver: input.expectedPlatformFeeReceiver,
      slippageBps: input.slippageBps,
      maxSlippageBps: input.maxSlippageBps,
      priorityFeeLamports,
      maxPriorityFeeLamports: input.maxPriorityFeeLamports,
      writableAccounts: parsed.writableAccounts,
      signerAccounts: parsed.signerAccounts
    });

    const unknownPrograms = instructions.some((item) => item.name === "UnknownProgramInstruction");
    const partiallyDecoded = instructions.some((item) => !item.explained);

    return {
      meta: buildMeta(input.meta),
      decodeStatus: unknownPrograms
        ? "unknown_program"
        : partiallyDecoded
          ? "partially_decoded"
          : findings.some((finding) => finding.severity === "critical")
            ? "needs_manual_verification"
            : "decoded",
      routeHint: input.routeHint,
      expectedRoute: input.expectedRoute,
      messageVersion: parsed.messageVersion,
      accountKeys: parsed.accountKeys,
      writableAccounts: parsed.writableAccounts,
      signerAccounts: parsed.signerAccounts,
      instructions,
      fees: {
        networkFeeLamports: 5000,
        priorityFeeLamports,
        platformFeeLamports: 0,
        totalLamports: 5000 + priorityFeeLamports
      },
      transfers: {
        solTransfers,
        splTokenTransfers
      },
      findings,
      safeToSign: !findings.some((item) => item.severity === "critical")
    };
  } catch (error) {
    return {
      meta: buildMeta({ ...input.meta, confidence: "low" }),
      decodeStatus: "needs_manual_verification",
      routeHint: input.routeHint,
      expectedRoute: input.expectedRoute,
      messageVersion: "unknown",
      accountKeys: [],
      writableAccounts: [],
      signerAccounts: [],
      instructions: [],
      fees: {
        networkFeeLamports: 0,
        priorityFeeLamports: 0,
        platformFeeLamports: 0,
        totalLamports: 0
      },
      transfers: {
        solTransfers: [],
        splTokenTransfers: []
      },
      findings: [
        {
          type: "unexplained_instruction",
          severity: "critical",
          message: `Unable to decode serialized transaction: ${error instanceof Error ? error.message : "unknown error"}`
        }
      ],
      safeToSign: false
    };
  }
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
      accounts: inst.accounts ?? [],
      warnings: explained ? [] : ["Instruction is not fully explained."]
    };
  });

  const findings = transactionSafetyCheck({
    instructions,
    platformFeeReceiver: input.platformFeeReceiver,
    routeHint: input.routeHint,
    expectedRoute: input.expectedRoute,
    slippageBps: input.slippageBps,
    maxSlippageBps: input.maxSlippageBps,
    priorityFeeLamports: input.priorityFeeLamports,
    maxPriorityFeeLamports: input.maxPriorityFeeLamports,
    writableAccounts: instructions.flatMap((item) =>
      item.accounts.filter((entry) => entry.isWritable).map((entry) => entry.pubkey)
    ),
    signerAccounts: instructions.flatMap((item) =>
      item.accounts.filter((entry) => entry.isSigner).map((entry) => entry.pubkey)
    ),
    solTransfers: []
  });

  const networkFeeLamports = input.networkFeeLamports ?? 5000;
  const priorityFeeLamports = input.priorityFeeLamports ?? 0;
  const platformFeeLamports = input.platformFeeLamports ?? 0;

  return {
    meta: buildMeta(),
    decodeStatus: instructions.some((item) => !item.explained) ? "partially_decoded" : "decoded",
    routeHint: input.routeHint,
    expectedRoute: input.expectedRoute,
    messageVersion: "unknown",
    accountKeys: Array.from(new Set(instructions.flatMap((item) => item.accounts.map((entry) => entry.pubkey)))),
    writableAccounts: Array.from(
      new Set(
        instructions.flatMap((item) => item.accounts.filter((entry) => entry.isWritable).map((entry) => entry.pubkey))
      )
    ),
    signerAccounts: Array.from(
      new Set(
        instructions.flatMap((item) => item.accounts.filter((entry) => entry.isSigner).map((entry) => entry.pubkey))
      )
    ),
    instructions,
    fees: {
      networkFeeLamports,
      priorityFeeLamports,
      platformFeeLamports,
      platformFeeReceiver: input.platformFeeReceiver,
      totalLamports: networkFeeLamports + priorityFeeLamports + platformFeeLamports
    },
    transfers: {
      solTransfers: [],
      splTokenTransfers: []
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

export interface TransactionSafetyCheckInput {
  instructions: DecodedInstruction[];
  routeHint?: string;
  expectedRoute?: string;
  platformFeeReceiver?: string;
  expectedPlatformFeeReceiver?: string;
  solTransfers: Array<{ from: string; to: string; lamports: number }>;
  writableAccounts: string[];
  signerAccounts: string[];
  slippageBps?: number;
  maxSlippageBps?: number;
  priorityFeeLamports?: number;
  maxPriorityFeeLamports?: number;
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

  const extraTransfers = input.solTransfers.filter(
    (transfer) => transfer.lamports > 0 && !input.instructions.some((inst) => inst.programId === PROGRAM_IDS.jupiterV6)
  );
  for (const transfer of extraTransfers) {
    findings.push({
      type: "extra_sol_transfer",
      severity: "critical",
      message: `Unexpected SOL transfer of ${transfer.lamports} lamports to ${transfer.to}.`
    });
  }

  const unexpectedAta = input.instructions.find((inst) =>
    inst.summary.toLowerCase().includes("associated token account")
  );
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

  if (
    input.expectedPlatformFeeReceiver &&
    input.platformFeeReceiver &&
    input.expectedPlatformFeeReceiver !== input.platformFeeReceiver
  ) {
    findings.push({
      type: "platform_fee_mismatch",
      severity: "critical",
      message: `Platform fee receiver mismatch: expected ${input.expectedPlatformFeeReceiver}, got ${input.platformFeeReceiver}.`
    });
  }

  const unexplained = input.instructions.filter((inst) => !inst.explained);
  if (unexplained.length > 0) {
    findings.push({
      type: "unexplained_instruction",
      severity: unexplained.length > 1 ? "critical" : "warning",
      message: `${unexplained.length} instruction(s) are only partially decoded.`
    });
  }

  if (input.routeHint && input.expectedRoute && input.routeHint !== input.expectedRoute) {
    findings.push({
      type: "route_mismatch",
      severity: "critical",
      message: `Decoded route (${input.routeHint}) does not match UI route (${input.expectedRoute}).`
    });
  }

  const writableUnknown = input.writableAccounts.filter(
    (account) => !input.instructions.flatMap((inst) => inst.accounts.map((entry) => entry.pubkey)).includes(account)
  );
  if (writableUnknown.length > 0) {
    findings.push({
      type: "writable_unknown_account",
      severity: "warning",
      message: `Writable accounts not referenced in instruction tree: ${writableUnknown.length}.`
    });
  }

  if (new Set(input.signerAccounts).size > 1) {
    findings.push({
      type: "multiple_authority_or_signer",
      severity: "warning",
      message: `Multiple signer accounts detected (${new Set(input.signerAccounts).size}).`
    });
  }

  if (
    typeof input.slippageBps === "number" &&
    typeof input.maxSlippageBps === "number" &&
    input.slippageBps > input.maxSlippageBps
  ) {
    findings.push({
      type: "high_slippage",
      severity: "critical",
      message: `Slippage ${input.slippageBps} bps exceeds configured cap ${input.maxSlippageBps} bps.`
    });
  }

  if (
    typeof input.priorityFeeLamports === "number" &&
    typeof input.maxPriorityFeeLamports === "number" &&
    input.priorityFeeLamports > input.maxPriorityFeeLamports
  ) {
    findings.push({
      type: "abnormal_priority_fee",
      severity: "warning",
      message: `Priority fee ${input.priorityFeeLamports} exceeds expected threshold ${input.maxPriorityFeeLamports}.`
    });
  }

  if (
    input.instructions.some((inst) => inst.name === "TokenTransfer") &&
    input.instructions.some((inst) => inst.name === "UnknownProgramInstruction")
  ) {
    findings.push({
      type: "token_balance_delta_mismatch",
      severity: "warning",
      message: "Token delta could not be fully verified due to unknown programs."
    });
  }

  return findings;
}
