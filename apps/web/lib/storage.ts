"use client";

import type { PaperTrade, WatchlistItem } from "@trenchflow/types";
import { STORAGE_KEYS } from "@trenchflow/shared";
import { loadLocal, saveLocal } from "./local-storage";

export type StorageMode = "local" | "api";

export class WatchlistStorage {
  constructor(private readonly mode: StorageMode = "local") {}

  async list(): Promise<WatchlistItem[]> {
    if (this.mode === "api") {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4001"}/api/watchlist`,
          { cache: "no-store" }
        );
        if (!response.ok) throw new Error("watchlist fetch failed");
        const json = (await response.json()) as { data: WatchlistItem[] };
        return json.data;
      } catch {
        return loadLocal(STORAGE_KEYS.watchlist, [] as WatchlistItem[]);
      }
    }

    return loadLocal(STORAGE_KEYS.watchlist, [] as WatchlistItem[]);
  }

  async save(items: WatchlistItem[]) {
    saveLocal(STORAGE_KEYS.watchlist, items);
  }
}

export class PaperTradeStorage {
  constructor(private readonly mode: StorageMode = "local") {}

  async list(): Promise<PaperTrade[]> {
    if (this.mode === "api") {
      // API list route is intentionally omitted in MVP; fallback to local cache.
      return loadLocal(STORAGE_KEYS.paperTrades, [] as PaperTrade[]);
    }
    return loadLocal(STORAGE_KEYS.paperTrades, [] as PaperTrade[]);
  }

  async save(items: PaperTrade[]) {
    saveLocal(STORAGE_KEYS.paperTrades, items);
  }
}
