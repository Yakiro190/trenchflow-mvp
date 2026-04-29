import type { PrismaClient } from "@prisma/client";
import type { TokenAnalysisReport } from "@trenchflow/types";

export interface TokenReportRepository {
  save(report: TokenAnalysisReport): Promise<void>;
  getLatest(address: string): Promise<TokenAnalysisReport | null>;
}

class MemoryTokenReportRepository implements TokenReportRepository {
  private readonly store = new Map<string, TokenAnalysisReport>();

  async save(report: TokenAnalysisReport) {
    this.store.set(report.address, report);
  }

  async getLatest(address: string) {
    return this.store.get(address) ?? null;
  }
}

class PrismaTokenReportRepository implements TokenReportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(report: TokenAnalysisReport) {
    await this.prisma.tokenRiskReport.create({
      data: {
        tokenAddress: report.address,
        humanFlowScore: report.humanFlow.score,
        devRiskScore: report.devRisk.score,
        impulseScore: report.impulse.score,
        cautionLevel: report.caution.level,
        reportJson: report
      }
    });
  }

  async getLatest(address: string) {
    const row = await this.prisma.tokenRiskReport.findFirst({
      where: { tokenAddress: address },
      orderBy: { createdAt: "desc" }
    });
    if (!row) return null;
    return row.reportJson as TokenAnalysisReport;
  }
}

export function createTokenReportRepository(params: {
  prisma?: PrismaClient;
  enableDatabase: boolean;
}): TokenReportRepository {
  if (params.enableDatabase && params.prisma) {
    return new PrismaTokenReportRepository(params.prisma);
  }

  return new MemoryTokenReportRepository();
}
