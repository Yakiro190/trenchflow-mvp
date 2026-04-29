import type { PrismaClient } from "@prisma/client";
import type { WatchlistItem } from "@trenchflow/types";

export interface WatchlistRepository {
  list(userId: string): Promise<WatchlistItem[]>;
  add(userId: string, item: WatchlistItem): Promise<WatchlistItem>;
  remove(userId: string, id: string): Promise<boolean>;
  update(userId: string, id: string, patch: Partial<WatchlistItem>): Promise<WatchlistItem | null>;
}

class MemoryWatchlistRepository implements WatchlistRepository {
  private readonly store = new Map<string, WatchlistItem[]>();

  async list(userId: string) {
    return this.store.get(userId) ?? [];
  }

  async add(userId: string, item: WatchlistItem) {
    const current = this.store.get(userId) ?? [];
    const next = [item, ...current.filter((existing) => existing.id !== item.id)];
    this.store.set(userId, next);
    return item;
  }

  async remove(userId: string, id: string) {
    const current = this.store.get(userId) ?? [];
    const next = current.filter((item) => item.id !== id);
    this.store.set(userId, next);
    return next.length !== current.length;
  }

  async update(userId: string, id: string, patch: Partial<WatchlistItem>) {
    const current = this.store.get(userId) ?? [];
    const index = current.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const updated = { ...current[index], ...patch, updatedAt: new Date().toISOString() };
    current[index] = updated;
    this.store.set(userId, current);
    return updated;
  }
}

class PrismaWatchlistRepository implements WatchlistRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string) {
    const rows = await this.prisma.watchlistItem.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
    return rows.map((row: any) => ({
      id: row.id,
      tokenAddress: row.tokenAddress,
      tokenName: row.tokenSymbol,
      tokenSymbol: row.tokenSymbol,
      priceUsd: 0,
      humanFlowScore: 0,
      devRiskScore: 0,
      lastSignal: "stored",
      notes: row.note ?? undefined,
      tags: [],
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString()
    }));
  }

  async add(userId: string, item: WatchlistItem) {
    const created = await this.prisma.watchlistItem.create({
      data: {
        userId,
        tokenAddress: item.tokenAddress,
        tokenSymbol: item.tokenSymbol,
        note: item.notes
      }
    });

    return {
      ...item,
      id: created.id,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString()
    };
  }

  async remove(_userId: string, id: string) {
    const result = await this.prisma.watchlistItem.deleteMany({ where: { id } });
    return result.count > 0;
  }

  async update(_userId: string, id: string, patch: Partial<WatchlistItem>) {
    const updated = await this.prisma.watchlistItem.update({
      where: { id },
      data: {
        note: patch.notes
      }
    });

    return {
      id: updated.id,
      tokenAddress: updated.tokenAddress,
      tokenName: updated.tokenSymbol,
      tokenSymbol: updated.tokenSymbol,
      priceUsd: 0,
      humanFlowScore: 0,
      devRiskScore: 0,
      lastSignal: "stored",
      notes: updated.note ?? undefined,
      tags: [],
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString()
    };
  }
}

export function createWatchlistRepository(params: {
  prisma?: PrismaClient;
  enableDatabase: boolean;
}): WatchlistRepository {
  if (params.enableDatabase && params.prisma) {
    return new PrismaWatchlistRepository(params.prisma);
  }

  return new MemoryWatchlistRepository();
}
