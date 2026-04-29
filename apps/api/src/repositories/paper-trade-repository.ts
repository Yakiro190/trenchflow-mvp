import type { PrismaClient } from "@prisma/client";
import type { PaperTrade } from "@trenchflow/types";

export interface PaperTradeRepository {
  list(userId: string): Promise<PaperTrade[]>;
  create(userId: string, trade: PaperTrade): Promise<PaperTrade>;
}

class MemoryPaperTradeRepository implements PaperTradeRepository {
  private readonly store = new Map<string, PaperTrade[]>();

  async list(userId: string) {
    return this.store.get(userId) ?? [];
  }

  async create(userId: string, trade: PaperTrade) {
    const current = this.store.get(userId) ?? [];
    this.store.set(userId, [trade, ...current]);
    return trade;
  }
}

class PrismaPaperTradeRepository implements PaperTradeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string) {
    const rows = await this.prisma.paperTrade.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
    return rows.map((row: any) => ({
      id: row.id,
      tokenAddress: row.tokenAddress,
      tokenSymbol: row.tokenSymbol,
      side: row.side === "buy" ? "buy" : "sell",
      entryPrice: Number(row.entryPrice),
      exitPrice: row.exitPrice ? Number(row.exitPrice) : undefined,
      sizeUsd: Number(row.sizeUsd),
      pnlUsd: row.pnlUsd ? Number(row.pnlUsd) : undefined,
      pnlPercent: row.pnlPercent ? Number(row.pnlPercent) : undefined,
      note: row.note ?? undefined,
      createdAt: row.createdAt.toISOString(),
      closedAt: row.closedAt?.toISOString()
    }));
  }

  async create(userId: string, trade: PaperTrade) {
    const created = await this.prisma.paperTrade.create({
      data: {
        userId,
        tokenAddress: trade.tokenAddress,
        tokenSymbol: trade.tokenSymbol,
        side: trade.side,
        entryPrice: trade.entryPrice,
        sizeUsd: trade.sizeUsd,
        note: trade.note
      }
    });

    return {
      ...trade,
      id: created.id,
      createdAt: created.createdAt.toISOString()
    };
  }
}

export function createPaperTradeRepository(params: {
  prisma?: PrismaClient;
  enableDatabase: boolean;
}): PaperTradeRepository {
  if (params.enableDatabase && params.prisma) {
    return new PrismaPaperTradeRepository(params.prisma);
  }

  return new MemoryPaperTradeRepository();
}
