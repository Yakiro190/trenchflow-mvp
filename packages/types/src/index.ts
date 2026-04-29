export type ScoreLabel = "Very Low" | "Low" | "Moderate" | "Elevated" | "High" | "Critical";

export type CautionLevel = "Low" | "Guarded" | "High" | "Extreme";

export type ScoreConfidence = "low" | "medium" | "high";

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

export interface TokenAnalysisReport {
  demo: boolean;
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
  caution: {
    level: CautionLevel;
    recommendation: string;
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
}

export interface DevLaunchRecord {
  token: string;
  launchDate: string;
  athMultiple: number;
  rugLike: boolean;
}

export interface DevTraceReport {
  demo: boolean;
  wallet: string;
  previousLaunches: number;
  migrationCount: number;
  averageAthMultiple: number;
  rugWarnings: string[];
  linkedWallets: string[];
  launches: DevLaunchRecord[];
}

export interface DecodedInstruction {
  index: number;
  programId: string;
  name: string;
  summary: string;
  explained: boolean;
  warnings?: string[];
}

export interface TransactionSafetyFinding {
  type:
    | "extra_sol_transfer"
    | "unknown_program"
    | "unexpected_token_account"
    | "suspicious_fee_receiver"
    | "unexplained_instruction"
    | "route_mismatch";
  severity: "info" | "warning" | "critical";
  message: string;
}

export interface DecodedTransactionReport {
  demo: boolean;
  routeHint?: string;
  expectedRoute?: string;
  instructions: DecodedInstruction[];
  fees: {
    networkFeeLamports: number;
    priorityFeeLamports: number;
    platformFeeLamports: number;
    platformFeeReceiver?: string;
    totalLamports: number;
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
  createdAt: string;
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
  createdAt: string;
  closedAt?: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  demo: boolean;
  data: T;
}
