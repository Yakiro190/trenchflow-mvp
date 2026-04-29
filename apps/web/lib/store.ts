"use client";

import { create } from "zustand";

export type AppTab =
  | "Terminal"
  | "Watchlist"
  | "Wallet Radar"
  | "DevTrace"
  | "Paper Mode"
  | "Security Center"
  | "Settings";

interface AppState {
  activeTab: AppTab;
  commandPaletteOpen: boolean;
  terminalAddress: string;
  setActiveTab: (tab: AppTab) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setTerminalAddress: (value: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeTab: "Terminal",
  commandPaletteOpen: false,
  terminalAddress: "",
  setActiveTab: (tab) => set({ activeTab: tab }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setTerminalAddress: (value) => set({ terminalAddress: value })
}));
