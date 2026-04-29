import type { PrismaClient } from "@prisma/client";
import type { DecodedTransactionReport } from "@trenchflow/types";

export interface DecodedTransactionRepository {
  save(report: DecodedTransactionReport): Promise<void>;
}

class MemoryDecodedTransactionRepository implements DecodedTransactionRepository {
  private readonly entries: DecodedTransactionReport[] = [];

  async save(report: DecodedTransactionReport) {
    this.entries.unshift(report);
  }
}

class PrismaDecodedTransactionRepository implements DecodedTransactionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(report: DecodedTransactionReport) {
    await this.prisma.decodedTransaction.create({
      data: {
        safeToSign: report.safeToSign,
        routeHint: report.routeHint,
        findings: report.findings,
        rawPayload: report
      }
    });
  }
}

export function createDecodedTransactionRepository(params: {
  prisma?: PrismaClient;
  enableDatabase: boolean;
}): DecodedTransactionRepository {
  if (params.enableDatabase && params.prisma) {
    return new PrismaDecodedTransactionRepository(params.prisma);
  }

  return new MemoryDecodedTransactionRepository();
}
