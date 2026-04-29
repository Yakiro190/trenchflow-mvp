"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import { AlertTriangle, CheckCircle2, CircleOff, Command, Plus, Trash2 } from "lucide-react";
import { demoWatchlistSeed, DEMO_TOKEN_ADDRESSES, STORAGE_KEYS } from "@trenchflow/shared";
import { priorityFeeConfig, slippageConfig, simulateTransactionPlaceholder, validateSolanaAddress } from "@trenchflow/solana";
import type { DecodedTransactionReport, DevTraceReport, PaperTrade, TokenAnalysisReport, WalletRadarRow, WatchlistItem } from "@trenchflow/types";
import { DemoBadge, GlassPanel, MetricCard, SectionHeading, SkeletonLine, StatusPill } from "@trenchflow/ui";
import { analyzeToken, decodeDemoTransaction, loadDevTrace, loadWalletRadar } from "@/lib/api";
import { formatUsd, shortAddress } from "@/lib/format";
import { loadLocal, saveLocal } from "@/lib/local-storage";
import { type AppTab, useAppStore } from "@/lib/store";

const TABS: AppTab[] = ["Terminal", "Watchlist", "Wallet Radar", "DevTrace", "Paper Mode", "Security Center", "Settings"];

export function Dashboard({ initialAddressFromQuery }: { initialAddressFromQuery?: string }) {
  const { connected } = useWallet();
  const { activeTab, setActiveTab, commandPaletteOpen, setCommandPaletteOpen, terminalAddress, setTerminalAddress } = useAppStore();

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [trackedWallets, setTrackedWallets] = useState<WalletRadarRow[]>([]);
  const [paperTrades, setPaperTrades] = useState<PaperTrade[]>([]);

  useEffect(() => {
    setWatchlist(loadLocal(STORAGE_KEYS.watchlist, demoWatchlistSeed()));
    setTrackedWallets(loadLocal(STORAGE_KEYS.trackedWallets, [] as WalletRadarRow[]));
    setPaperTrades(loadLocal(STORAGE_KEYS.paperTrades, [] as PaperTrade[]));
  }, []);

  useEffect(() => {
    if (!initialAddressFromQuery) return;
    if (validateSolanaAddress(initialAddressFromQuery).valid) {
      setTerminalAddress(initialAddressFromQuery);
      setActiveTab("Terminal");
    }
  }, [initialAddressFromQuery, setActiveTab, setTerminalAddress]);

  useEffect(() => saveLocal(STORAGE_KEYS.watchlist, watchlist), [watchlist]);
  useEffect(() => saveLocal(STORAGE_KEYS.trackedWallets, trackedWallets), [trackedWallets]);
  useEffect(() => saveLocal(STORAGE_KEYS.paperTrades, paperTrades), [paperTrades]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const commandPressed = isMac ? event.metaKey : event.ctrlKey;

      if (commandPressed && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen(true);
      }

      if (event.key === "Escape") {
        setCommandPaletteOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setCommandPaletteOpen]);

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1400px] px-4 pb-8 pt-6 md:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">TrenchFlow Terminal</p>
          <h1 className="text-2xl font-semibold text-zinc-100">See the signal. Decode the trap. Execute before the crowd.</h1>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill status={connected ? "connected" : "disconnected"} />
          <DemoBadge />
          <WalletMultiButton className="!h-10 !rounded-md !bg-emerald-400 !text-black !text-sm hover:!bg-emerald-300" />
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-md border px-3 py-1.5 text-sm transition ${
              activeTab === tab
                ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200"
                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/20"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
          {activeTab === "Terminal" ? <TerminalTab connected={connected} initialAddress={terminalAddress} onAddressChange={setTerminalAddress} /> : null}
          {activeTab === "Watchlist" ? <WatchlistTab watchlist={watchlist} setWatchlist={setWatchlist} /> : null}
          {activeTab === "Wallet Radar" ? <WalletRadarTab trackedWallets={trackedWallets} setTrackedWallets={setTrackedWallets} /> : null}
          {activeTab === "DevTrace" ? <DevTraceTab /> : null}
          {activeTab === "Paper Mode" ? <PaperModeTab paperTrades={paperTrades} setPaperTrades={setPaperTrades} /> : null}
          {activeTab === "Security Center" ? <SecurityCenterTab /> : null}
          {activeTab === "Settings" ? <SettingsTab /> : null}
        </motion.div>
      </AnimatePresence>

      <CommandPalette open={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} onPick={(value) => setTerminalAddress(value)} />
    </div>
  );
}

function TerminalTab({
  connected,
  initialAddress,
  onAddressChange
}: {
  connected: boolean;
  initialAddress: string;
  onAddressChange: (value: string) => void;
}) {
  const [address, setAddress] = useState(initialAddress || DEMO_TOKEN_ADDRESSES[0] || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<TokenAnalysisReport | null>(null);

  useEffect(() => {
    setAddress(initialAddress || DEMO_TOKEN_ADDRESSES[0] || "");
  }, [initialAddress]);

  const runAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await analyzeToken(address);
      setReport(data.report);
      onAddressChange(address);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to analyze token");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const simulation = useMemo(() => simulateTransactionPlaceholder(address), [address]);

  return (
    <div className="space-y-4">
      <GlassPanel className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Paste Solana contract address"
            className="min-w-[280px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-300/40"
          />
          <button onClick={runAnalyze} disabled={loading} className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-60">
            {loading ? "Analyzing..." : "Analyze token"}
          </button>
          <div className="text-xs text-zinc-500">Cmd/Ctrl + K to open CA search</div>
        </div>

        {!connected ? (
          <div className="rounded-md border border-amber-400/30 bg-amber-400/10 p-2 text-xs text-amber-200">
            Demo mode active: wallet is disconnected and execution presets are disabled.
          </div>
        ) : null}

        {error ? <div className="rounded-md border border-rose-400/30 bg-rose-400/10 p-2 text-sm text-rose-200">{error}</div> : null}

        {loading ? (
          <div className="grid gap-2 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <GlassPanel key={idx}>
                <SkeletonLine className="mb-2 w-24" />
                <SkeletonLine className="w-32" />
              </GlassPanel>
            ))}
          </div>
        ) : report ? (
          <>
            <div className="grid gap-2 md:grid-cols-3">
              <MetricCard label="Token" value={`${report.tokenName} (${report.tokenSymbol})`} sub={shortAddress(report.address)} />
              <MetricCard label="Price" value={formatUsd(report.priceUsd)} sub={`MCap ${formatUsd(report.marketCapUsd)}`} />
              <MetricCard label="24h volume" value={formatUsd(report.volume24hUsd)} />
              <MetricCard label="HumanFlow" value={report.humanFlow.score} sub={report.humanFlow.label} trend="up" />
              <MetricCard label="DevRisk" value={report.devRisk.score} sub={report.devRisk.label} trend="down" />
              <MetricCard label="Impulse" value={report.impulse.score} sub={report.impulse.label} trend="up" />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <GlassPanel>
                <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Chart placeholder</p>
                <div className="h-40 rounded-md border border-white/10 bg-gradient-to-b from-white/5 to-transparent p-2">
                  <svg viewBox="0 0 400 120" className="h-full w-full">
                    <polyline fill="none" stroke="#3BF96D" strokeWidth="2" points="0,90 45,82 98,70 120,73 170,40 220,55 290,35 360,48 400,20" />
                  </svg>
                </div>
              </GlassPanel>
              <GlassPanel>
                <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Wallet cluster visualization placeholder</p>
                <div className="h-40 rounded-md border border-white/10 bg-black/45 p-3 text-xs text-zinc-400">
                  Cluster map: dev wallet center + 3 linked funding wallets + 14 fresh wallets in first 120s.
                </div>
              </GlassPanel>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <GlassPanel className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Execution presets</p>
                <div className="grid grid-cols-2 gap-2">
                  {["Buy 0.2 SOL", "Buy 0.5 SOL", "Buy 1 SOL", "Sell 25%", "Sell 50%", "Sell 100%"].map((item) => (
                    <button key={item} disabled={!connected} className="rounded-md border border-white/10 bg-black/45 px-2 py-2 text-xs text-zinc-300 disabled:opacity-40">
                      {item}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs">
                    {slippageConfig.map((item) => (
                      <option key={item.bps}>{`Slippage ${item.label}`}</option>
                    ))}
                  </select>
                  <select className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs">
                    {priorityFeeConfig.map((item) => (
                      <option key={item.microLamports}>{`${item.label} priority`}</option>
                    ))}
                  </select>
                </div>
              </GlassPanel>
              <GlassPanel className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Transaction simulation panel</p>
                <p className="text-sm text-zinc-300">Expected out: {simulation.expectedOutAmount} {simulation.expectedOutSymbol}</p>
                <p className="text-sm text-zinc-400">Price impact: {simulation.priceImpactPercent}%</p>
                <p className="text-sm text-zinc-400">Compute units estimate: {simulation.computeUnitsEstimate}</p>
                <p className="rounded-md border border-amber-400/20 bg-amber-400/5 p-2 text-xs text-amber-200">{simulation.warnings[0]}</p>
              </GlassPanel>
            </div>
          </>
        ) : (
          <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-400">Paste a token address and run analysis to unlock report modules.</div>
        )}
      </GlassPanel>
    </div>
  );
}

function WatchlistTab({ watchlist, setWatchlist }: { watchlist: WatchlistItem[]; setWatchlist: React.Dispatch<React.SetStateAction<WatchlistItem[]>> }) {
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("Manual add from terminal");

  const addItem = async () => {
    const valid = validateSolanaAddress(address);
    if (!valid.valid) return;
    const report = await analyzeToken(address);
    setWatchlist((prev) => [
      {
        id: `wl-${Date.now()}`,
        tokenAddress: report.report.address,
        tokenName: report.report.tokenName,
        tokenSymbol: report.report.tokenSymbol,
        priceUsd: report.report.priceUsd,
        humanFlowScore: report.report.humanFlow.score,
        devRiskScore: report.report.devRisk.score,
        lastSignal: label,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
    setAddress("");
  };

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading eyebrow="Watchlist" title="Track contracts you keep revisiting." description="Local only for MVP. Stored in your browser." />
      <div className="flex flex-wrap gap-2">
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Token address" className="min-w-[280px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm" />
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Last signal note" className="min-w-[200px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm" />
        <button onClick={addItem} className="inline-flex items-center gap-1 rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black">
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>
      {watchlist.length === 0 ? (
        <div className="rounded-md border border-white/10 bg-black/40 p-4 text-sm text-zinc-500">No tokens yet. Add one from Terminal or manually here.</div>
      ) : (
        <div className="overflow-hidden rounded-md border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-zinc-500">
              <tr>
                <th className="px-3 py-2">Token</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">HumanFlow</th>
                <th className="px-3 py-2">DevRisk</th>
                <th className="px-3 py-2">Last signal</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {watchlist.map((item) => (
                <tr key={item.id} className="border-t border-white/5">
                  <td className="px-3 py-2 text-zinc-200">{item.tokenSymbol} · {shortAddress(item.tokenAddress)}</td>
                  <td className="px-3 py-2 text-zinc-300">{formatUsd(item.priceUsd)}</td>
                  <td className="px-3 py-2 text-emerald-300">{item.humanFlowScore}</td>
                  <td className="px-3 py-2 text-rose-300">{item.devRiskScore}</td>
                  <td className="px-3 py-2 text-zinc-400">{item.lastSignal}</td>
                  <td className="px-3 py-2">
                    <button onClick={() => setWatchlist((prev) => prev.filter((entry) => entry.id !== item.id))} className="text-zinc-400 hover:text-rose-300">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassPanel>
  );
}

function WalletRadarTab({ trackedWallets, setTrackedWallets }: { trackedWallets: WalletRadarRow[]; setTrackedWallets: React.Dispatch<React.SetStateAction<WalletRadarRow[]>> }) {
  const [wallet, setWallet] = useState("");
  const [label, setLabel] = useState("Custom wallet");
  const [loading, setLoading] = useState(false);
  const [demoRows, setDemoRows] = useState<WalletRadarRow[]>([]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loadWalletRadar()
      .then((result: Awaited<ReturnType<typeof loadWalletRadar>>) => {
        if (mounted) setDemoRows(result.rows);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const addWallet = () => {
    const valid = validateSolanaAddress(wallet);
    if (!valid.valid) return;
    setTrackedWallets((prev) => [
      {
        wallet,
        label,
        winRate: 0,
        avgEntrySeconds: 0,
        recentBuys: [],
        devClusterLinkRisk: false,
        notes: "New custom wallet"
      },
      ...prev
    ]);
    setWallet("");
  };

  const rows = [...trackedWallets, ...demoRows];

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading eyebrow="Wallet radar" title="Track wallets before they become obvious." description="Live data adapter is ready; showing clearly marked demo fields in MVP." />
      <div className="flex flex-wrap gap-2">
        <input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="Wallet address" className="min-w-[280px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm" />
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label" className="min-w-[180px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm" />
        <button onClick={addWallet} className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black">Track wallet</button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <SkeletonLine key={idx} className="h-7" />
          ))}
        </div>
      ) : rows.length ? (
        <div className="overflow-hidden rounded-md border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-zinc-500">
              <tr>
                <th className="px-3 py-2">Wallet</th>
                <th className="px-3 py-2">Label</th>
                <th className="px-3 py-2">Win rate</th>
                <th className="px-3 py-2">Avg entry</th>
                <th className="px-3 py-2">Recent buys</th>
                <th className="px-3 py-2">Risk</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={`${item.wallet}-${item.label}`} className="border-t border-white/5">
                  <td className="px-3 py-2 font-mono text-xs text-zinc-300">{shortAddress(item.wallet)}</td>
                  <td className="px-3 py-2 text-zinc-200">{item.label}</td>
                  <td className="px-3 py-2 text-zinc-300">{item.winRate}%</td>
                  <td className="px-3 py-2 text-zinc-300">{item.avgEntrySeconds}s</td>
                  <td className="px-3 py-2 text-zinc-400">{item.recentBuys.join(", ") || "-"}</td>
                  <td className="px-3 py-2">
                    {item.devClusterLinkRisk ? (
                      <span className="inline-flex rounded-full border border-rose-400/30 bg-rose-400/10 px-2 py-0.5 text-xs text-rose-300">Dev-linked</span>
                    ) : (
                      <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-300">Clear</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-md border border-white/10 bg-black/40 p-3 text-sm text-zinc-500">No tracked wallets yet.</div>
      )}
    </GlassPanel>
  );
}

function DevTraceTab() {
  const [wallet, setWallet] = useState(DEMO_TOKEN_ADDRESSES[1] || "");
  const [report, setReport] = useState<DevTraceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadDevTrace(wallet);
      setReport(result.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to fetch dev trace");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading eyebrow="DevTrace" title="Deployer history before you touch size." description="Launch history, migration count, and rug-like warning patterns." />
      <div className="flex flex-wrap gap-2">
        <input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="Dev wallet" className="min-w-[300px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm" />
        <button onClick={run} className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black" disabled={loading}>
          {loading ? "Loading..." : "Run DevTrace"}
        </button>
      </div>
      {error ? <div className="rounded-md border border-rose-400/20 bg-rose-400/5 p-2 text-sm text-rose-300">{error}</div> : null}
      {report ? (
        <>
          <div className="grid gap-2 md:grid-cols-4">
            <MetricCard label="Previous launches" value={report.previousLaunches} />
            <MetricCard label="Migration count" value={report.migrationCount} />
            <MetricCard label="Avg ATH" value={`${report.averageAthMultiple}x`} />
            <MetricCard label="Warnings" value={report.rugWarnings.length} trend={report.rugWarnings.length > 1 ? "down" : "neutral"} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <GlassPanel>
              <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Rug-like behavior warnings</p>
              <ul className="space-y-1 text-sm text-zinc-300">
                {report.rugWarnings.map((warning) => (
                  <li key={warning} className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-300" />
                    {warning}
                  </li>
                ))}
              </ul>
            </GlassPanel>
            <GlassPanel>
              <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Linked wallets graph placeholder</p>
              <div className="h-32 rounded-md border border-white/10 bg-black/45 p-2 text-xs text-zinc-400">
                Dev wallet center node with {report.linkedWallets.length} linked funding paths.
              </div>
            </GlassPanel>
          </div>

          <div className="overflow-hidden rounded-md border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-black/50 text-zinc-500">
                <tr>
                  <th className="px-3 py-2">Token</th>
                  <th className="px-3 py-2">Launch date</th>
                  <th className="px-3 py-2">ATH</th>
                  <th className="px-3 py-2">Rug-like</th>
                </tr>
              </thead>
              <tbody>
                {report.launches.map((item) => (
                  <tr key={`${item.token}-${item.launchDate}`} className="border-t border-white/5">
                    <td className="px-3 py-2 text-zinc-200">{item.token}</td>
                    <td className="px-3 py-2 text-zinc-400">{new Date(item.launchDate).toLocaleDateString()}</td>
                    <td className="px-3 py-2 text-zinc-300">{item.athMultiple}x</td>
                    <td className="px-3 py-2">{item.rugLike ? "⚠️" : "✅"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">Paste a dev wallet and run DevTrace.</div>
      )}
    </GlassPanel>
  );
}

function PaperModeTab({ paperTrades, setPaperTrades }: { paperTrades: PaperTrade[]; setPaperTrades: React.Dispatch<React.SetStateAction<PaperTrade[]>> }) {
  const [tokenAddress, setTokenAddress] = useState(DEMO_TOKEN_ADDRESSES[0] || "");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [entryPrice, setEntryPrice] = useState("0.0012");
  const [sizeUsd, setSizeUsd] = useState("250");
  const [note, setNote] = useState("Testing turbo preset");

  const createTrade = () => {
    const valid = validateSolanaAddress(tokenAddress);
    if (!valid.valid) return;
    const trade: PaperTrade = {
      id: `pt-${Date.now()}`,
      tokenAddress,
      tokenSymbol: `SIM-${tokenAddress.slice(0, 3)}`,
      side,
      entryPrice: Number(entryPrice),
      sizeUsd: Number(sizeUsd),
      note,
      createdAt: new Date().toISOString()
    };
    setPaperTrades((prev) => [trade, ...prev]);
  };

  const closeTrade = (id: string) => {
    setPaperTrades((prev) =>
      prev.map((trade) => {
        if (trade.id !== id || trade.exitPrice) return trade;
        const exitPrice = Number((trade.entryPrice * (1 + (Math.random() * 0.2 - 0.1))).toFixed(6));
        const pnlPercent = Number((((exitPrice - trade.entryPrice) / trade.entryPrice) * 100).toFixed(2));
        const pnlUsd = Number(((trade.sizeUsd * pnlPercent) / 100).toFixed(2));
        return {
          ...trade,
          exitPrice,
          pnlPercent,
          pnlUsd,
          closedAt: new Date().toISOString()
        };
      })
    );
  };

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading eyebrow="Paper mode" title="Stress-test presets without real capital." description="Store fake entries locally and replay launch behavior." />
      <div className="grid gap-2 md:grid-cols-5">
        <input value={tokenAddress} onChange={(e) => setTokenAddress(e.target.value)} className="rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm" placeholder="Token address" />
        <select value={side} onChange={(e) => setSide(e.target.value as "buy" | "sell")} className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm">
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
        <input value={entryPrice} onChange={(e) => setEntryPrice(e.target.value)} className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm" placeholder="Entry" />
        <input value={sizeUsd} onChange={(e) => setSizeUsd(e.target.value)} className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm" placeholder="Size USD" />
        <button onClick={createTrade} className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black">Create paper trade</button>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm" placeholder="Notes" rows={2} />

      <div className="rounded-md border border-white/10 bg-black/45 p-3 text-sm text-zinc-300">
        Replay-style launch strip: T+0s detection → T+20s first wallet cluster → T+45s first pullback → T+70s breakout retest.
      </div>

      {paperTrades.length === 0 ? (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">No paper trades yet.</div>
      ) : (
        <div className="overflow-hidden rounded-md border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-zinc-500">
              <tr>
                <th className="px-3 py-2">Token</th>
                <th className="px-3 py-2">Side</th>
                <th className="px-3 py-2">Entry</th>
                <th className="px-3 py-2">Exit</th>
                <th className="px-3 py-2">PnL</th>
                <th className="px-3 py-2">Notes</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {paperTrades.map((trade) => (
                <tr key={trade.id} className="border-t border-white/5">
                  <td className="px-3 py-2 text-zinc-200">{shortAddress(trade.tokenAddress)}</td>
                  <td className="px-3 py-2 text-zinc-300">{trade.side}</td>
                  <td className="px-3 py-2 text-zinc-300">{trade.entryPrice}</td>
                  <td className="px-3 py-2 text-zinc-300">{trade.exitPrice ?? "open"}</td>
                  <td className={`px-3 py-2 ${trade.pnlUsd && trade.pnlUsd >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{trade.pnlUsd ? `${trade.pnlUsd} USD (${trade.pnlPercent}%)` : "-"}</td>
                  <td className="px-3 py-2 text-zinc-400">{trade.note}</td>
                  <td className="px-3 py-2">
                    {!trade.exitPrice ? (
                      <button onClick={() => closeTrade(trade.id)} className="rounded border border-white/10 px-2 py-1 text-xs text-zinc-300">Close</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassPanel>
  );
}

function SecurityCenterTab() {
  const [decoded, setDecoded] = useState<DecodedTransactionReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    decodeDemoTransaction()
      .then((data: Awaited<ReturnType<typeof decodeDemoTransaction>>) => {
        if (mounted) setDecoded(data);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <GlassPanel className="space-y-4">
      <SectionHeading eyebrow="Security center" title="Never sign what you cannot read." description="Transaction decoder + safety checks are mandatory before execution actions." />

      <div className="grid gap-3 md:grid-cols-2">
        <GlassPanel>
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Permission explanation</p>
          <ul className="space-y-1 text-sm text-zinc-300">
            <li>• activeTab + scripting only for visible page CA detection</li>
            <li>• storage only for local watchlist and paper mode</li>
            <li>• sidePanel for compact risk UI</li>
            <li>• no seed phrase collection, ever</li>
          </ul>
        </GlassPanel>
        <GlassPanel>
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Wallet hygiene checklist</p>
          <ul className="space-y-1 text-sm text-zinc-300">
            <li>• use burner wallet for first fill</li>
            <li>• verify fee receiver before every signature</li>
            <li>• block transactions with unexplained instructions</li>
            <li>• rotate hot-wallet exposure daily</li>
          </ul>
        </GlassPanel>
      </div>

      {loading ? (
        <div className="space-y-2">
          <SkeletonLine />
          <SkeletonLine />
          <SkeletonLine />
        </div>
      ) : decoded ? (
        <GlassPanel>
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Example decoded transaction</p>
          <div className="mb-2 grid gap-1 text-sm text-zinc-300">
            <p>Network fee: {decoded.fees.networkFeeLamports} lamports</p>
            <p>Priority fee: {decoded.fees.priorityFeeLamports} lamports</p>
            <p>Platform fee: {decoded.fees.platformFeeLamports} lamports</p>
            <p>Total: {decoded.fees.totalLamports} lamports</p>
          </div>
          <div className="space-y-1 rounded-md border border-white/10 bg-black/40 p-2 text-sm">
            {decoded.instructions.map((item) => (
              <div key={item.index} className="flex items-center justify-between">
                <span className="text-zinc-300">#{item.index} {item.name}</span>
                {item.explained ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-4 w-4" />explained</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-300"><CircleOff className="h-4 w-4" />unknown</span>
                )}
              </div>
            ))}
          </div>
          {decoded.findings.length ? (
            <div className="mt-2 space-y-1 rounded-md border border-rose-400/20 bg-rose-400/10 p-2 text-xs text-rose-200">
              {decoded.findings.map((finding, idx) => (
                <p key={`${finding.type}-${idx}`}>{finding.message}</p>
              ))}
            </div>
          ) : (
            <div className="mt-2 rounded-md border border-emerald-400/20 bg-emerald-400/10 p-2 text-xs text-emerald-200">No hidden instruction patterns found in this sample.</div>
          )}
          <p className="mt-3 text-sm font-semibold text-amber-200">Never sign what you cannot read.</p>
        </GlassPanel>
      ) : (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">Decoder unavailable.</div>
      )}
    </GlassPanel>
  );
}

function SettingsTab() {
  return (
    <GlassPanel className="space-y-4">
      <SectionHeading eyebrow="Settings" title="Execution defaults" description="Configure local defaults for demo and live routing handoff." />
      <div className="grid gap-3 md:grid-cols-2">
        <GlassPanel>
          <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">API mode</p>
          <p className="text-sm text-zinc-300">Auto fallback enabled. If API key adapters are missing, TrenchFlow switches to clearly labeled demo fixtures.</p>
        </GlassPanel>
        <GlassPanel>
          <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Safety mode</p>
          <p className="text-sm text-zinc-300">Block route mismatch + unexplained instruction by default.</p>
        </GlassPanel>
      </div>
    </GlassPanel>
  );
}

function CommandPalette({
  open,
  onClose,
  onPick
}: {
  open: boolean;
  onClose: () => void;
  onPick: (value: string) => void;
}) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (open) setValue("");
  }, [open]);

  if (!open) return null;

  const select = (address: string) => {
    onPick(address);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-6" onClick={onClose}>
      <div className="mt-16 w-full max-w-xl rounded-xl border border-white/10 bg-[#0a0a0c] p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center gap-2 text-xs text-zinc-500">
          <Command className="h-4 w-4" />
          Contract quick search (Esc to close)
        </div>
        <input
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Paste address or pick demo token"
          className="mb-2 w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-300/40"
        />
        <div className="space-y-1">
          {DEMO_TOKEN_ADDRESSES.filter((item) => item.includes(value)).map((address) => (
            <button key={address} onClick={() => select(address)} className="flex w-full items-center justify-between rounded-md border border-white/5 bg-black/40 px-2 py-2 text-left text-xs hover:border-emerald-300/30">
              <span className="font-mono text-zinc-300">{address}</span>
              <span className="text-zinc-500">demo</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
