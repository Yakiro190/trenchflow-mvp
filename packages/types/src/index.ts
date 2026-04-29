export type ScoreLabel = "Very Low" | "Low" | "Moderate" | "Elevated" | "High" | "Critical";

export type CautionLevel = "Low" | "Guarded" | "High" | "Extreme";

export type ScoreConfidence = "low" | "medium" | "high";

export type DataSource = "demo" | "dexscreener" | "birdeye" | "solana-rpc" | "unknown";

export interface SourceMeta {
  source: DataSource;
  demo: boolean;
  fetchedAt: string;
  confidence: ScoreConfidence;
  stale: boolean;
}

export interface ScoreResult {
  score: number;
  label: ScoreLabel;
  confidence: ScoreConfidence;
  reasons: string[];
  warnings: string[];
}

export interface HumanFlowInputs {
  uniqueBuyers: number;
  buyerVelocity: number;
  topHolderConcentration: number;
  bundleConcentration: number;
  freshWalletRatio: number;
  botRepeatPattern: number;
  liquidityStability: number;
  socialVelocity: number;
}

export interface DevRiskInputs {
  previousLaunches: number;
  rugLikeHistory: number;
  linkedFundingWallets: number;
  earlySupplyConcentration: number;
  liquidityRemovalBehavior: number;
  repeatedDeployerPattern: number;
}

export interface ImpulseInputs {
  buyVelocity: number;
  volumeAcceleration: number;
  smartWalletEntries: number;
  retracementStrength: number;
  sellPressure: number;
  liquidityDepth: number;
  socialAcceleration: number;
}

export interface TokenOverview {
  address: string;
  symbol: string;
  name: string;
  priceUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
  priceChange1hPct: number;
  pairUrl?: string;
}

export interface TokenLiquidity {
  liquidityUsd: number;
  lockedRatio: number;
  poolCount: number;
  liquidityStability: number;
}

export interface TokenHoldersSummary {
  top10Concentration: number;
  top20Concentration: number;
  uniqueHolders: number;
  freshWalletRatio: number;
  smartWalletOverlap: number;
}

export interface TokenTradesSummary {
  buyCount5m: number;
  sellCount5m: number;
  buyVolume5mUsd: number;
  sellVolume5mUsd: number;
  bundleConcentration: number;
  botRepeatPattern: number;
}

export interface TokenSocialSignals {
  mentionsPerMinute: number;
  socialVelocity: number;
  socialAcceleration: number;
  sourceCount: number;
}

export interface TokenMarketDataset {
  meta: SourceMeta;
  overview: TokenOverview;
  liquidity: TokenLiquidity;
  holders: TokenHoldersSummary;
  trades: TokenTradesSummary;
  social: TokenSocialSignals;
  dev: {
    previousLaunches: number;
    rugLikeHistory: number;
    linkedFundingWallets: number;
    earlySupplyConcentration: number;
    liquidityRemovalBehavior: number;
    repeatedDeployerPattern: number;
    devWallet: string;
  };
}

export interface TokenRiskMetrics {
  uniqueBuyers: number;
  buyerVelocity: number;
  topHolderConcentration: number;
  bundleConcentration: number;
  freshWalletRatio: number;
  botRepeatPattern: number;
  liquidityStability: number;
  liquidityUsd: number;
  socialVelocity: number;
  smartWalletOverlap: number;
  freshWalletSwarmWarning: boolean;
  holdersConcentrationTop10: number;
  devWallet: string;
}

export interface RiskExplanation {
  title: string;
  summary: string;
  details: string[];
}

export interface CautionSummary {
  level: CautionLevel;
  recommendation: string;
  blockers: string[];
}

export interface TokenAnalysisReport {
  meta: SourceMeta;
  address: string;
  tokenName: string;
  tokenSymbol: string;
  lastUpdatedAt: string;
  marketCapUsd: number;
  priceUsd: number;
  volume24hUsd: number;
  metrics: TokenRiskMetrics;
  humanFlow: ScoreResult;
  devRisk: ScoreResult;
  impulse: ScoreResult;
  caution: CautionSummary;
  explanations: {
    humanFlow: RiskExplanation;
    devRisk: RiskExplanation;
    impulse: RiskExplanation;
  };
}

export interface WalletRadarRow {
  wallet: string;
  label: string;
  winRate: number;
  avgEntrySeconds: number;
  recentBuys: string[];
  devClusterLinkRisk: boolean;
  notes?: string;
  qualityScore?: number;
  whyTracked?: string;
  confidence?: ScoreConfidence;
}

export interface DevLaunchRecord {
  token: string;
  launchDate: string;
  athMultiple: number;
  rugLike: boolean;
  timeToDumpHours?: number;
}

export interface DevTraceReport {
  meta: SourceMeta;
  wallet: string;
  previousLaunches: number;
  migrationCount: number;
  averageAthMultiple: number;
  rugWarnings: string[];
  linkedWallets: string[];
  launches: DevLaunchRecord[];
  repeatMetadata?: {
    tokenNamingPattern: string;
    fundingSourceReuse: string;
    averageTimeToDumpHours: number;
    migrationRate: number;
  };
}

export interface DecodedInstructionAccount {
  pubkey: string;
  isSigner: boolean;
  isWritable: boolean;
}

export interface DecodedInstruction {
  index: number;
  programId: string;
  name: string;
  summary: string;
  explained: boolean;
  rawData?: string;
  accounts: DecodedInstructionAccount[];
  warnings?: string[];
}

export interface TransactionSafetyFinding {
  type:
    | "extra_sol_transfer"
    | "unknown_program"
    | "unexpected_token_account"
    | "suspicious_fee_receiver"
    | "unexplained_instruction"
    | "route_mismatch"
    | "platform_fee_mismatch"
    | "writable_unknown_account"
    | "multiple_authority_or_signer"
    | "token_balance_delta_mismatch"
    | "high_slippage"
    | "abnormal_priority_fee";
  severity: "info" | "warning" | "critical";
  message: string;
}

export interface DecodedTransactionReport {
  meta: SourceMeta;
  decodeStatus: "decoded" | "partially_decoded" | "unknown_program" | "needs_manual_verification";
  routeHint?: string;
  expectedRoute?: string;
  messageVersion: "legacy" | "v0" | "unknown";
  accountKeys: string[];
  writableAccounts: string[];
  signerAccounts: string[];
  instructions: DecodedInstruction[];
  fees: {
    networkFeeLamports: number;
    priorityFeeLamports: number;
    platformFeeLamports: number;
    platformFeeReceiver?: string;
    totalLamports: number;
  };
  transfers: {
    solTransfers: Array<{ from: string; to: string; lamports: number }>;
    splTokenTransfers: Array<{ mint: string; from: string; to: string; amountRaw: string }>;
  };
  findings: TransactionSafetyFinding[];
  safeToSign: boolean;
}

export interface WatchlistItem {
  id: string;
  tokenAddress: string;
  tokenName: string;
  tokenSymbol: string;
  priceUsd: number;
  humanFlowScore: number;
  devRiskScore: number;
  lastSignal: string;
  riskChange?: number;
  notes?: string;
  tags?: string[];
  lastCheckedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaperTrade {
  id: string;
  tokenAddress: string;
  tokenSymbol: string;
  side: "buy" | "sell";
  entryPrice: number;
  exitPrice?: number;
  sizeUsd: number;
  pnlUsd?: number;
  pnlPercent?: number;
  note?: string;
  tags?: string[];
  strategyPresetTested?: string;
  createdAt: string;
  closedAt?: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  demo: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}
