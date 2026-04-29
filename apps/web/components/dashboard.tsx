"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  AlertTriangle,
  CheckCircle2,
  Command,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2
} from "lucide-react";
import {
  DEMO_TOKEN_ADDRESSES,
  DEMO_WALLET_RADAR,
  buildDemoDevTrace,
  demoWatchlistSeed,
  STORAGE_KEYS
} from "@trenchflow/shared";
import { buildSwapQuoteAdapter, priorityFeeConfig, slippageConfig, validateSolanaAddress } from "@trenchflow/solana";
import type {
  DecodedTransactionReport,
  DevTraceReport,
  PaperTrade,
  TokenAnalysisReport,
  WatchlistItem,
  WalletRadarRow
} from "@trenchflow/types";
import {
  DemoBadge,
  GlassPanel,
  MetricCard,
  SectionHeading,
  SkeletonLine,
  StatusPill,
  TerminalFeed
} from "@trenchflow/ui";
import {
  analyzeToken,
  createWatchlistItem,
  decodeDemoTransaction,
  decodeTransaction,
  loadDevTrace,
  loadWalletRadar
} from "@/lib/api";
import { formatUsd, shortAddress } from "@/lib/format";
import { loadLocal, saveLocal } from "@/lib/local-storage";
import { PaperTradeStorage, type StorageMode, WatchlistStorage } from "@/lib/storage";
import { type AppTab, useAppStore } from "@/lib/store";

const DATA_MODE_KEY = "trenchflow.data.mode.v1";
const TABS: AppTab[] = [
  "Terminal",
  "Watchlist",
  "Wallet Radar",
  "DevTrace",
  "Paper Mode",
  "Security Center",
  "Settings"
];

export function Dashboard({ initialAddressFromQuery }: { initialAddressFromQuery?: string }) {
  const { connected } = useWallet();
  const { activeTab, setActiveTab, commandPaletteOpen, setCommandPaletteOpen, terminalAddress, setTerminalAddress } =
    useAppStore();

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [trackedWallets, setTrackedWallets] = useState<WalletRadarRow[]>([]);
  const [paperTrades, setPaperTrades] = useState<PaperTrade[]>([]);
  const [dataMode, setDataMode] = useState<StorageMode>("local");

  useEffect(() => {
    const mode = loadLocal<StorageMode>(DATA_MODE_KEY, "local");
    setDataMode(mode);
  }, []);

  useEffect(() => {
    saveLocal(DATA_MODE_KEY, dataMode);
  }, [dataMode]);

  useEffect(() => {
    const watchlistStorage = new WatchlistStorage(dataMode);
    const paperStorage = new PaperTradeStorage(dataMode);

    watchlistStorage.list().then((items) => setWatchlist(items.length ? items : demoWatchlistSeed()));
    paperStorage.list().then((items) => setPaperTrades(items));
    setTrackedWallets(loadLocal(STORAGE_KEYS.trackedWallets, [] as WalletRadarRow[]));
  }, [dataMode]);

  useEffect(() => {
    const watchlistStorage = new WatchlistStorage(dataMode);
    const paperStorage = new PaperTradeStorage(dataMode);
    watchlistStorage.save(watchlist);
    paperStorage.save(paperTrades);
  }, [watchlist, paperTrades, dataMode]);

  useEffect(() => saveLocal(STORAGE_KEYS.trackedWallets, trackedWallets), [trackedWallets]);

  useEffect(() => {
    if (!initialAddressFromQuery) return;
    if (validateSolanaAddress(initialAddressFromQuery).valid) {
      setTerminalAddress(initialAddressFromQuery);
      setActiveTab("Terminal");
    }
  }, [initialAddressFromQuery, setActiveTab, setTerminalAddress]);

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
    <div className="mx-auto min-h-screen w-full max-w-[1500px] px-4 pb-8 pt-6 md:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">TrenchFlow Terminal</p>
          <h1 className="text-2xl font-semibold text-zinc-100">Trade the signal only after you decode the trap.</h1>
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
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
        >
          {activeTab === "Terminal" ? (
            <TerminalTab connected={connected} initialAddress={terminalAddress} onAddressChange={setTerminalAddress} />
          ) : null}
          {activeTab === "Watchlist" ? (
            <WatchlistTab watchlist={watchlist} setWatchlist={setWatchlist} mode={dataMode} />
          ) : null}
          {activeTab === "Wallet Radar" ? (
            <WalletRadarTab trackedWallets={trackedWallets} setTrackedWallets={setTrackedWallets} />
          ) : null}
          {activeTab === "DevTrace" ? <DevTraceTab /> : null}
          {activeTab === "Paper Mode" ? (
            <PaperModeTab paperTrades={paperTrades} setPaperTrades={setPaperTrades} />
          ) : null}
          {activeTab === "Security Center" ? <SecurityCenterTab /> : null}
          {activeTab === "Settings" ? <SettingsTab mode={dataMode} onChangeMode={setDataMode} /> : null}
        </motion.div>
      </AnimatePresence>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onPick={(value) => setTerminalAddress(value)}
      />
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
  const [quoteProvider, setQuoteProvider] = useState<"jupiter" | "raydium" | "pumpfun">("jupiter");
  const [quoteAmount, setQuoteAmount] = useState("0.5");
  const [quoteOut, setQuoteOut] = useState<string>("--");
  const [slippageBps, setSlippageBps] = useState(100);
  const [priorityMicro, setPriorityMicro] = useState(5000);
  const [manualHighRiskOverride, setManualHighRiskOverride] = useState(false);
  const [decoderPreview, setDecoderPreview] = useState<DecodedTransactionReport | null>(null);

  useEffect(() => {
    setAddress(initialAddress || DEMO_TOKEN_ADDRESSES[0] || "");
  }, [initialAddress]);

  useEffect(() => {
    decodeDemoTransaction().then(setDecoderPreview);
  }, []);

  const runAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await analyzeToken(address);
      setReport(data.report);
      onAddressChange(address);
      setManualHighRiskOverride(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to analyze token");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const refreshQuote = async () => {
    const amount = Number(quoteAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const adapter = buildSwapQuoteAdapter(quoteProvider);
    const quote = await adapter.getQuote({
      fromMint: "So11111111111111111111111111111111111111112",
      toMint: report?.address ?? "So11111111111111111111111111111111111111112",
      amount,
      slippageBps
    });

    setQuoteOut(`${quote.outAmount.toFixed(4)} ${report?.tokenSymbol ?? "TOKEN"}`);
  };

  const cautionHigh = report ? report.caution.level === "High" || report.caution.level === "Extreme" : true;
  const decoderHasCritical = decoderPreview?.findings.some((item) => item.severity === "critical") ?? false;

  const executionLockedReason = !connected
    ? "Wallet disconnected"
    : cautionHigh && !manualHighRiskOverride
      ? "High caution requires manual override"
      : decoderHasCritical
        ? "Decoder contains critical findings"
        : null;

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
          <button
            onClick={runAnalyze}
            disabled={loading}
            className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
          >
            {loading ? "Analyzing..." : "Analyze token"}
          </button>
          <div className="text-xs text-zinc-500">Cmd/Ctrl + K</div>
        </div>

        {!connected ? (
          <LockMessage text="Wallet disconnected. Execution stays locked until wallet is connected." />
        ) : null}
        {report?.meta.demo ? (
          <LockMessage text="Demo analysis active. Quotes and execution are simulation-only." tone="amber" />
        ) : null}
        {error ? <LockMessage text={error} tone="rose" /> : null}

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
            <GlassPanel className="space-y-2 bg-black/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-zinc-400">Token</p>
                  <h2 className="text-2xl font-semibold">
                    {report.tokenName} <span className="text-zinc-500">({report.tokenSymbol})</span>
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/10 px-2 py-1 text-xs text-zinc-300">
                    {report.meta.source}
                  </span>
                  <span className="rounded-full border border-white/10 px-2 py-1 text-xs text-zinc-300">
                    confidence: {report.meta.confidence}
                  </span>
                  <button
                    onClick={() => navigator.clipboard.writeText(report.address)}
                    className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-300"
                  >
                    <Copy className="inline h-3.5 w-3.5" /> copy
                  </button>
                  <a
                    href={`https://dexscreener.com/solana/${report.address}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-300"
                  >
                    <ExternalLink className="inline h-3.5 w-3.5" /> chart
                  </a>
                </div>
              </div>
              <p className="font-mono text-xs text-zinc-500">{report.address}</p>
            </GlassPanel>

            <div className="grid gap-2 md:grid-cols-4">
              <MetricCard
                label="Price"
                value={formatUsd(report.priceUsd)}
                sub={`MCap ${formatUsd(report.marketCapUsd)}`}
              />
              <MetricCard label="HumanFlow" value={report.humanFlow.score} sub={report.humanFlow.label} trend="up" />
              <MetricCard label="DevRisk" value={report.devRisk.score} sub={report.devRisk.label} trend="down" />
              <MetricCard label="Impulse" value={report.impulse.score} sub={report.impulse.label} trend="up" />
            </div>

            <GlassPanel className="space-y-2 border-emerald-400/25 bg-emerald-400/5">
              <p className="text-sm font-semibold text-emerald-300">Caution: {report.caution.level}</p>
              <p className="text-sm text-zinc-200">{report.caution.recommendation}</p>
              {report.caution.blockers.length ? (
                <ul className="list-disc space-y-1 pl-5 text-xs text-rose-300">
                  {report.caution.blockers.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </GlassPanel>

            <div className="grid gap-3 md:grid-cols-3">
              <ExplanationPanel title="HumanFlow explanation" details={report.explanations.humanFlow.details} />
              <ExplanationPanel title="DevRisk explanation" details={report.explanations.devRisk.details} tone="rose" />
              <ExplanationPanel title="Impulse explanation" details={report.explanations.impulse.details} />
            </div>

            <div className="grid gap-2 md:grid-cols-5">
              <MetricCard label="Liquidity" value={formatUsd(report.metrics.liquidityUsd)} />
              <MetricCard label="Top 10 holders" value={`${report.metrics.holdersConcentrationTop10.toFixed(2)}%`} />
              <MetricCard label="Bundle risk" value={`${report.metrics.bundleConcentration.toFixed(2)}%`} />
              <MetricCard label="Smart overlap" value={`${(report.metrics.smartWalletOverlap * 100).toFixed(2)}%`} />
              <MetricCard label="Social velocity" value={report.metrics.socialVelocity.toFixed(2)} />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <GlassPanel className="space-y-3">
                <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Route + quote panel</p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={quoteProvider}
                    onChange={(event) => setQuoteProvider(event.target.value as typeof quoteProvider)}
                    className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs"
                  >
                    <option value="jupiter">Jupiter</option>
                    <option value="raydium">Raydium</option>
                    <option value="pumpfun">Pump.fun</option>
                  </select>
                  <input
                    value={quoteAmount}
                    onChange={(event) => setQuoteAmount(event.target.value)}
                    className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs"
                  />
                  <select
                    value={slippageBps}
                    onChange={(event) => setSlippageBps(Number(event.target.value))}
                    className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs"
                  >
                    {slippageConfig.map((item) => (
                      <option value={item.bps} key={item.bps}>{`Slippage ${item.label}`}</option>
                    ))}
                  </select>
                  <select
                    value={priorityMicro}
                    onChange={(event) => setPriorityMicro(Number(event.target.value))}
                    className="rounded-md border border-white/10 bg-black/50 px-2 py-2 text-xs"
                  >
                    {priorityFeeConfig.map((item) => (
                      <option value={item.microLamports} key={item.microLamports}>{`${item.label} priority`}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2">
                  {["0.2", "0.5", "1", "2"].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setQuoteAmount(preset)}
                      className="rounded-md border border-white/10 bg-black/45 px-2 py-1 text-xs text-zinc-300"
                    >
                      {preset} SOL
                    </button>
                  ))}
                </div>

                <button
                  onClick={refreshQuote}
                  className="inline-flex items-center gap-2 rounded-md border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Quote refresh
                </button>

                <p className="text-sm text-zinc-300">Quote out: {quoteOut}</p>
                <p className="text-xs text-zinc-500">
                  Route preview: {quoteProvider.toUpperCase()} · slippage {slippageBps} bps · priority {priorityMicro}{" "}
                  μ-lamports
                </p>
              </GlassPanel>

              <GlassPanel className="space-y-3">
                <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Execution panel</p>

                <div className="rounded-md border border-white/10 bg-black/45 p-2 text-xs text-zinc-400">
                  Transaction preview is simulation-only in this MVP. Wallet confirmation is required for any future
                  live execution.
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={manualHighRiskOverride}
                    onChange={(event) => setManualHighRiskOverride(event.target.checked)}
                    className="rounded border-white/20"
                  />
                  Manual override high-risk lock
                </label>

                {executionLockedReason ? (
                  <div className="rounded-md border border-rose-400/20 bg-rose-400/10 p-2 text-xs text-rose-200">
                    Execution locked: {executionLockedReason}
                  </div>
                ) : (
                  <div className="rounded-md border border-emerald-400/20 bg-emerald-400/10 p-2 text-xs text-emerald-200">
                    Execution checks passed (simulation mode).
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {["Buy 0.2 SOL", "Buy 0.5 SOL", "Buy 1 SOL", "Sell 25%", "Sell 50%", "Sell 100%"].map((item) => (
                    <button
                      key={item}
                      disabled={Boolean(executionLockedReason)}
                      className="rounded-md border border-white/10 bg-black/45 px-2 py-2 text-xs text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </GlassPanel>
            </div>

            <GlassPanel className="space-y-2">
              <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Decoder preview</p>
              {decoderPreview ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-white/15 px-2 py-0.5">
                      {decoderPreview.decodeStatus}
                    </span>
                    <span className="rounded-full border border-white/15 px-2 py-0.5">
                      safe: {decoderPreview.safeToSign ? "yes" : "no"}
                    </span>
                  </div>
                  <TerminalFeed
                    rows={decoderPreview.instructions.slice(0, 5).map((inst) => ({
                      label: `#${inst.index} ${inst.name}`,
                      value: inst.summary,
                      tone: inst.explained ? "good" : "bad"
                    }))}
                  />
                </>
              ) : (
                <p className="text-xs text-zinc-500">Decoder unavailable.</p>
              )}
            </GlassPanel>
          </>
        ) : (
          <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-400">
            Paste a token address and run analysis.
          </div>
        )}
      </GlassPanel>
    </div>
  );
}

function WatchlistTab({
  watchlist,
  setWatchlist,
  mode
}: {
  watchlist: WatchlistItem[];
  setWatchlist: React.Dispatch<React.SetStateAction<WatchlistItem[]>>;
  mode: StorageMode;
}) {
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("Manual add");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("manual");
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "risk" | "flow">("recent");

  const addItem = async () => {
    const valid = validateSolanaAddress(address);
    if (!valid.valid) return;

    const report = await analyzeToken(address);

    const item: WatchlistItem = {
      id: `wl-${Date.now()}`,
      tokenAddress: report.report.address,
      tokenName: report.report.tokenName,
      tokenSymbol: report.report.tokenSymbol,
      priceUsd: report.report.priceUsd,
      humanFlowScore: report.report.humanFlow.score,
      devRiskScore: report.report.devRisk.score,
      lastSignal: label,
      notes,
      tags: tags
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      riskChange: 0,
      lastCheckedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setWatchlist((prev) => [item, ...prev]);

    if (mode === "api") {
      try {
        await createWatchlistItem({
          tokenAddress: item.tokenAddress,
          tokenName: item.tokenName,
          tokenSymbol: item.tokenSymbol,
          priceUsd: item.priceUsd,
          humanFlowScore: item.humanFlowScore,
          devRiskScore: item.devRiskScore,
          lastSignal: item.lastSignal,
          notes: item.notes,
          tags: item.tags,
          riskChange: item.riskChange,
          lastCheckedAt: item.lastCheckedAt
        });
      } catch {
        // local copy already persisted
      }
    }

    setAddress("");
    setNotes("");
  };

  const filtered = watchlist
    .filter((item) => {
      const query = filter.trim().toLowerCase();
      if (!query) return true;
      return (
        item.tokenSymbol.toLowerCase().includes(query) ||
        item.tokenAddress.toLowerCase().includes(query) ||
        item.notes?.toLowerCase().includes(query) ||
        item.tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    })
    .sort((a, b) => {
      if (sortBy === "risk") return b.devRiskScore - a.devRiskScore;
      if (sortBy === "flow") return b.humanFlowScore - a.humanFlowScore;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading
        eyebrow="Watchlist"
        title="Track tokens with context, not just addresses."
        description={`Storage mode: ${mode}. Add notes, tags, and risk deltas.`}
      />
      <div className="grid gap-2 md:grid-cols-5">
        <input
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="Token address"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm"
        />
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Last signal"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        />
        <input
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Notes"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        />
        <input
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          placeholder="Tags (comma)"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        />
        <button
          onClick={addItem}
          className="inline-flex items-center justify-center gap-1 rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter by symbol, address, notes, tags"
            className="w-full rounded-md border border-white/10 bg-black/50 pl-8 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        >
          <option value="recent">Sort: Most recent</option>
          <option value="risk">Sort: Highest DevRisk</option>
          <option value="flow">Sort: Highest HumanFlow</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-white/10 bg-black/40 p-4 text-sm text-zinc-500">
          No watchlist matches found.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-zinc-500">
              <tr>
                <th className="px-3 py-2">Token</th>
                <th className="px-3 py-2">HumanFlow</th>
                <th className="px-3 py-2">DevRisk</th>
                <th className="px-3 py-2">Notes / Tags</th>
                <th className="px-3 py-2">Last checked</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-t border-white/5">
                  <td className="px-3 py-2 text-zinc-200">
                    {item.tokenSymbol} · {shortAddress(item.tokenAddress)}
                  </td>
                  <td className="px-3 py-2 text-emerald-300">{item.humanFlowScore}</td>
                  <td className="px-3 py-2 text-rose-300">{item.devRiskScore}</td>
                  <td className="px-3 py-2 text-zinc-400">
                    <p>{item.notes ?? "-"}</p>
                    <p className="text-xs text-zinc-500">{item.tags?.join(", ") ?? "no tags"}</p>
                  </td>
                  <td className="px-3 py-2 text-zinc-500">
                    {item.lastCheckedAt ? new Date(item.lastCheckedAt).toLocaleString() : "-"}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => setWatchlist((prev) => prev.filter((entry) => entry.id !== item.id))}
                      className="text-zinc-400 hover:text-rose-300"
                    >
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

function WalletRadarTab({
  trackedWallets,
  setTrackedWallets
}: {
  trackedWallets: WalletRadarRow[];
  setTrackedWallets: React.Dispatch<React.SetStateAction<WalletRadarRow[]>>;
}) {
  const [wallet, setWallet] = useState("");
  const [label, setLabel] = useState("Custom wallet");
  const [whyTracked, setWhyTracked] = useState("Signal follower");
  const [loading, setLoading] = useState(false);
  const [demoRows, setDemoRows] = useState<WalletRadarRow[]>(DEMO_WALLET_RADAR);

  useEffect(() => {
    setLoading(true);
    loadWalletRadar()
      .then((result) => setDemoRows(result.rows.length ? result.rows : DEMO_WALLET_RADAR))
      .finally(() => setLoading(false));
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
        notes: "New wallet",
        whyTracked,
        qualityScore: 50,
        confidence: "low"
      },
      ...prev
    ]);
    setWallet("");
  };

  const rows = [...trackedWallets, ...demoRows];

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading
        eyebrow="Wallet radar"
        title="Track wallet quality, timing, and cluster risk."
        description="Confidence and dev-link explanations are surfaced before copying any wallet move."
      />
      <div className="grid gap-2 md:grid-cols-4">
        <input
          value={wallet}
          onChange={(event) => setWallet(event.target.value)}
          placeholder="Wallet address"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm"
        />
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Label"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        />
        <input
          value={whyTracked}
          onChange={(event) => setWhyTracked(event.target.value)}
          placeholder="Why tracked"
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        />
        <button onClick={addWallet} className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black">
          Track wallet
        </button>
      </div>

      <GlassPanel>
        <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Cluster graph placeholder</p>
        <div className="h-32 rounded-md border border-white/10 bg-black/45 p-3 text-xs text-zinc-400">
          Graph node map: tracked wallet clusters, funding hubs, and suspected deployer-link edges.
        </div>
      </GlassPanel>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <SkeletonLine key={idx} className="h-7" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-zinc-500">
              <tr>
                <th className="px-3 py-2">Wallet</th>
                <th className="px-3 py-2">Quality</th>
                <th className="px-3 py-2">Entry timing</th>
                <th className="px-3 py-2">Recent tokens</th>
                <th className="px-3 py-2">Why tracked</th>
                <th className="px-3 py-2">Dev-link risk</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={`${item.wallet}-${item.label}`} className="border-t border-white/5">
                  <td className="px-3 py-2 font-mono text-xs text-zinc-300">{shortAddress(item.wallet)}</td>
                  <td className="px-3 py-2 text-zinc-300">{item.qualityScore ?? 0}</td>
                  <td className="px-3 py-2 text-zinc-300">{item.avgEntrySeconds}s</td>
                  <td className="px-3 py-2 text-zinc-400">{item.recentBuys.join(", ") || "-"}</td>
                  <td className="px-3 py-2 text-zinc-400">{item.whyTracked ?? item.notes ?? "-"}</td>
                  <td className="px-3 py-2">
                    {item.devClusterLinkRisk ? (
                      <span className="inline-flex rounded-full border border-rose-400/30 bg-rose-400/10 px-2 py-0.5 text-xs text-rose-300">
                        Linked risk
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-300">
                        Clear
                      </span>
                    )}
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
      setReport(buildDemoDevTrace(wallet));
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading
        eyebrow="DevTrace"
        title="Deployer cluster intelligence before sizing up."
        description="Timeline, funding source reuse, migration rate, and rug-like patterns are shown explicitly."
      />
      <div className="flex flex-wrap gap-2">
        <input
          value={wallet}
          onChange={(event) => setWallet(event.target.value)}
          placeholder="Dev wallet"
          className="min-w-[300px] flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm"
        />
        <button
          onClick={run}
          className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black"
          disabled={loading}
        >
          {loading ? "Loading..." : "Run DevTrace"}
        </button>
      </div>
      {error ? <LockMessage text={error} tone="rose" /> : null}
      {report ? (
        <>
          <div className="grid gap-2 md:grid-cols-5">
            <MetricCard label="Previous launches" value={report.previousLaunches} />
            <MetricCard label="Migration count" value={report.migrationCount} />
            <MetricCard label="Average ATH" value={`${report.averageAthMultiple}x`} />
            <MetricCard label="Meta: avg dump" value={`${report.repeatMetadata?.averageTimeToDumpHours ?? "-"}h`} />
            <MetricCard label="Source" value={report.meta.source} sub={report.meta.demo ? "demo" : "live"} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <GlassPanel>
              <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Deployer cluster card</p>
              <p className="text-sm text-zinc-300">
                Funding source reuse: {report.repeatMetadata?.fundingSourceReuse ?? "unknown"}
              </p>
              <p className="text-sm text-zinc-300">
                Token naming pattern: {report.repeatMetadata?.tokenNamingPattern ?? "unknown"}
              </p>
              <p className="text-sm text-zinc-300">Migration rate: {report.repeatMetadata?.migrationRate ?? "-"}</p>
            </GlassPanel>
            <GlassPanel>
              <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Funding wallet graph placeholder</p>
              <div className="h-28 rounded-md border border-white/10 bg-black/45 p-2 text-xs text-zinc-400">
                Wallet graph: deployer node + {report.linkedWallets.length} linked funding nodes.
              </div>
            </GlassPanel>
          </div>

          <GlassPanel>
            <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Rug-like pattern explanations</p>
            <ul className="space-y-1 text-sm text-zinc-300">
              {report.rugWarnings.map((warning) => (
                <li key={warning} className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-300" />
                  {warning}
                </li>
              ))}
            </ul>
          </GlassPanel>

          <div className="overflow-hidden rounded-md border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-black/50 text-zinc-500">
                <tr>
                  <th className="px-3 py-2">Token</th>
                  <th className="px-3 py-2">Launch</th>
                  <th className="px-3 py-2">ATH</th>
                  <th className="px-3 py-2">Time to dump</th>
                  <th className="px-3 py-2">Rug-like</th>
                </tr>
              </thead>
              <tbody>
                {report.launches.map((item) => (
                  <tr key={`${item.token}-${item.launchDate}`} className="border-t border-white/5">
                    <td className="px-3 py-2 text-zinc-200">{item.token}</td>
                    <td className="px-3 py-2 text-zinc-400">{new Date(item.launchDate).toLocaleDateString()}</td>
                    <td className="px-3 py-2 text-zinc-300">{item.athMultiple}x</td>
                    <td className="px-3 py-2 text-zinc-300">{item.timeToDumpHours ?? "-"}h</td>
                    <td className="px-3 py-2">{item.rugLike ? "⚠️" : "✅"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">
          Paste a dev wallet and run DevTrace.
        </div>
      )}
    </GlassPanel>
  );
}

function PaperModeTab({
  paperTrades,
  setPaperTrades
}: {
  paperTrades: PaperTrade[];
  setPaperTrades: React.Dispatch<React.SetStateAction<PaperTrade[]>>;
}) {
  const [tokenAddress, setTokenAddress] = useState(DEMO_TOKEN_ADDRESSES[0] || "");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [entryPrice, setEntryPrice] = useState("0.0012");
  const [sizeUsd, setSizeUsd] = useState("250");
  const [note, setNote] = useState("Testing turbo preset");
  const [tags, setTags] = useState("breakout,scalp");
  const [strategyPreset, setStrategyPreset] = useState("Turbo Entry");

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
      tags: tags
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      strategyPresetTested: strategyPreset,
      createdAt: new Date().toISOString()
    };

    setPaperTrades((prev) => [trade, ...prev]);
  };

  const closeTrade = (id: string, exitPriceRaw: string) => {
    const exitPrice = Number(exitPriceRaw);
    if (!Number.isFinite(exitPrice) || exitPrice <= 0) return;

    setPaperTrades((prev) =>
      prev.map((trade) => {
        if (trade.id !== id || trade.exitPrice) return trade;

        const pnlPercent =
          trade.side === "buy"
            ? ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100
            : ((trade.entryPrice - exitPrice) / trade.entryPrice) * 100;

        const pnlUsd = (trade.sizeUsd * pnlPercent) / 100;

        return {
          ...trade,
          exitPrice,
          pnlPercent: Number(pnlPercent.toFixed(2)),
          pnlUsd: Number(pnlUsd.toFixed(2)),
          closedAt: new Date().toISOString()
        };
      })
    );
  };

  return (
    <GlassPanel className="space-y-3">
      <SectionHeading
        eyebrow="Paper mode"
        title="Test strategy presets with realistic PnL math."
        description="Create positions from token reports and close with manual exit prices."
      />
      <div className="grid gap-2 md:grid-cols-6">
        <input
          value={tokenAddress}
          onChange={(event) => setTokenAddress(event.target.value)}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm"
          placeholder="Token address"
        />
        <select
          value={side}
          onChange={(event) => setSide(event.target.value as "buy" | "sell")}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        >
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
        <input
          value={entryPrice}
          onChange={(event) => setEntryPrice(event.target.value)}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
          placeholder="Entry"
        />
        <input
          value={sizeUsd}
          onChange={(event) => setSizeUsd(event.target.value)}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
          placeholder="Size USD"
        />
        <input
          value={strategyPreset}
          onChange={(event) => setStrategyPreset(event.target.value)}
          className="rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
          placeholder="Strategy preset"
        />
        <button onClick={createTrade} className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black">
          Create
        </button>
      </div>
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        className="w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        rows={2}
        placeholder="Notes"
      />
      <input
        value={tags}
        onChange={(event) => setTags(event.target.value)}
        className="w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm"
        placeholder="Tags (comma separated)"
      />

      <GlassPanel>
        <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Launch replay timeline</p>
        <p className="text-sm text-zinc-300">
          T+0 detection → T+20s first buy wall → T+45s pullback → T+75s reclaim → T+100s distribution risk.
        </p>
      </GlassPanel>

      {paperTrades.length === 0 ? (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">
          No paper trades yet.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-md border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-black/50 text-zinc-500">
                <tr>
                  <th className="px-3 py-2">Token</th>
                  <th className="px-3 py-2">Side</th>
                  <th className="px-3 py-2">Entry</th>
                  <th className="px-3 py-2">Exit</th>
                  <th className="px-3 py-2">PnL</th>
                  <th className="px-3 py-2">Preset</th>
                  <th className="px-3 py-2">Close</th>
                </tr>
              </thead>
              <tbody>
                {paperTrades.map((trade) => (
                  <PaperTradeRow key={trade.id} trade={trade} onClose={closeTrade} />
                ))}
              </tbody>
            </table>
          </div>

          <GlassPanel>
            <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Exportable PnL card</p>
            <p className="text-sm text-zinc-300">
              Closed trades: {paperTrades.filter((item) => item.closedAt).length} · Net PnL:{" "}
              {formatUsd(paperTrades.reduce((sum, item) => sum + (item.pnlUsd ?? 0), 0))}
            </p>
          </GlassPanel>
        </div>
      )}
    </GlassPanel>
  );
}

function SecurityCenterTab() {
  const [input, setInput] = useState("");
  const [decoded, setDecoded] = useState<DecodedTransactionReport | null>(null);
  const [loading, setLoading] = useState(false);

  const decodeNow = async () => {
    setLoading(true);
    try {
      const report = input.trim()
        ? await decodeTransaction({
            serialized: input.trim(),
            routeHint: "jupiter",
            expectedRoute: "jupiter",
            slippageBps: 100
          })
        : await decodeDemoTransaction();
      setDecoded(report);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    decodeNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GlassPanel className="space-y-4">
      <SectionHeading
        eyebrow="Security center"
        title="Never sign what you cannot read."
        description="Paste a serialized transaction, decode instruction tree, and review safety findings before signing."
      />

      <div className="grid gap-2 md:grid-cols-2">
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Paste base64/base58 serialized transaction or leave empty for sample"
          rows={6}
          className="w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs"
        />
        <GlassPanel>
          <p className="text-xs text-zinc-400">Decode labels are explicit:</p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-300">
            <li>decoded</li>
            <li>partially decoded</li>
            <li>unknown program</li>
            <li>needs manual verification</li>
          </ul>
        </GlassPanel>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={decodeNow}
          className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-black"
          disabled={loading}
        >
          {loading ? "Decoding..." : "Decode"}
        </button>
        <button
          onClick={() => setInput("")}
          className="rounded-md border border-white/10 px-3 py-2 text-sm text-zinc-200"
        >
          Use sample
        </button>
        <button
          onClick={() => {
            if (decoded) navigator.clipboard.writeText(JSON.stringify(decoded, null, 2));
          }}
          className="rounded-md border border-white/10 px-3 py-2 text-sm text-zinc-200"
        >
          Copy decoded report
        </button>
        <button
          onClick={() => setDecoded(null)}
          className="rounded-md border border-white/10 px-3 py-2 text-sm text-zinc-200"
        >
          Clear report
        </button>
      </div>

      {decoded ? (
        <>
          <div className="grid gap-2 md:grid-cols-4">
            <MetricCard label="Decode status" value={decoded.decodeStatus} />
            <MetricCard label="Route hint" value={decoded.routeHint ?? "-"} />
            <MetricCard label="Total fee" value={`${decoded.fees.totalLamports} lamports`} />
            <MetricCard
              label="Sign verdict"
              value={decoded.safeToSign ? "Safe" : "Unsafe"}
              trend={decoded.safeToSign ? "up" : "down"}
            />
          </div>

          <GlassPanel>
            <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Instruction tree</p>
            <div className="space-y-1 text-sm">
              {decoded.instructions.map((item) => (
                <div key={item.index} className="rounded-md border border-white/10 bg-black/40 p-2">
                  <p className="text-zinc-200">
                    #{item.index} {item.name} <span className="text-zinc-500">({shortAddress(item.programId)})</span>
                  </p>
                  <p className="text-xs text-zinc-400">{item.summary}</p>
                  {item.warnings?.length ? <p className="text-xs text-amber-200">{item.warnings.join(" · ")}</p> : null}
                </div>
              ))}
            </div>
          </GlassPanel>

          <GlassPanel>
            <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Risk findings</p>
            {decoded.findings.length ? (
              <ul className="space-y-1 text-sm">
                {decoded.findings.map((finding, index) => (
                  <li
                    key={`${finding.type}-${index}`}
                    className={finding.severity === "critical" ? "text-rose-300" : "text-amber-200"}
                  >
                    {finding.severity.toUpperCase()}: {finding.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-emerald-300">No findings in current decode sample.</p>
            )}
          </GlassPanel>
        </>
      ) : (
        <div className="rounded-md border border-white/10 bg-black/35 p-3 text-sm text-zinc-500">
          No decoded report.
        </div>
      )}
    </GlassPanel>
  );
}

function SettingsTab({ mode, onChangeMode }: { mode: StorageMode; onChangeMode: (mode: StorageMode) => void }) {
  return (
    <GlassPanel className="space-y-4">
      <SectionHeading
        eyebrow="Settings"
        title="Data and execution defaults"
        description="Switch between local mode and API-backed mode. API mode still falls back safely to demo/local cache."
      />
      <div className="grid gap-3 md:grid-cols-2">
        <GlassPanel>
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Storage mode</p>
          <div className="flex gap-2">
            <button
              onClick={() => onChangeMode("local")}
              className={`rounded-md border px-3 py-2 text-xs ${mode === "local" ? "border-emerald-400/50 text-emerald-200" : "border-white/10 text-zinc-300"}`}
            >
              Local
            </button>
            <button
              onClick={() => onChangeMode("api")}
              className={`rounded-md border px-3 py-2 text-xs ${mode === "api" ? "border-emerald-400/50 text-emerald-200" : "border-white/10 text-zinc-300"}`}
            >
              API
            </button>
          </div>
          <p className="mt-2 text-xs text-zinc-500">Mode affects watchlist and paper trade persistence behavior.</p>
        </GlassPanel>
        <GlassPanel>
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Security locks</p>
          <ul className="space-y-1 text-xs text-zinc-300">
            <li>• High caution requires explicit manual override.</li>
            <li>• Decoder critical findings lock execution.</li>
            <li>• Wallet disconnect locks execution.</li>
            <li>• Demo source displays &quot;simulation only&quot; warnings.</li>
          </ul>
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

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-6" onClick={onClose}>
      <div
        className="mt-16 w-full max-w-xl rounded-xl border border-white/10 bg-[#0a0a0c] p-3 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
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
            <button
              key={address}
              onClick={() => {
                onPick(address);
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-md border border-white/5 bg-black/40 px-2 py-2 text-left text-xs hover:border-emerald-300/30"
            >
              <span className="font-mono text-zinc-300">{address}</span>
              <span className="text-zinc-500">demo</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function LockMessage({ text, tone = "amber" }: { text: string; tone?: "amber" | "rose" }) {
  return (
    <div
      className={`rounded-md border p-2 text-xs ${tone === "rose" ? "border-rose-400/30 bg-rose-400/10 text-rose-200" : "border-amber-400/30 bg-amber-400/10 text-amber-200"}`}
    >
      {text}
    </div>
  );
}

function ExplanationPanel({
  title,
  details,
  tone = "emerald"
}: {
  title: string;
  details: string[];
  tone?: "emerald" | "rose";
}) {
  return (
    <GlassPanel className="space-y-2">
      <p className={`text-xs uppercase tracking-[0.16em] ${tone === "rose" ? "text-rose-300" : "text-emerald-300"}`}>
        {title}
      </p>
      <ul className="space-y-1 text-xs text-zinc-300">
        {details.slice(0, 5).map((item) => (
          <li key={item}>• {item}</li>
        ))}
      </ul>
    </GlassPanel>
  );
}

function PaperTradeRow({ trade, onClose }: { trade: PaperTrade; onClose: (id: string, exitPriceRaw: string) => void }) {
  const [exitPrice, setExitPrice] = useState("");

  return (
    <tr className="border-t border-white/5">
      <td className="px-3 py-2 text-zinc-200">{shortAddress(trade.tokenAddress)}</td>
      <td className="px-3 py-2 text-zinc-300">{trade.side}</td>
      <td className="px-3 py-2 text-zinc-300">{trade.entryPrice}</td>
      <td className="px-3 py-2 text-zinc-300">{trade.exitPrice ?? "open"}</td>
      <td className={`px-3 py-2 ${trade.pnlUsd && trade.pnlUsd >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
        {trade.pnlUsd ? `${trade.pnlUsd} USD (${trade.pnlPercent}%)` : "-"}
      </td>
      <td className="px-3 py-2 text-zinc-400">{trade.strategyPresetTested ?? "-"}</td>
      <td className="px-3 py-2">
        {!trade.exitPrice ? (
          <div className="flex items-center gap-2">
            <input
              value={exitPrice}
              onChange={(event) => setExitPrice(event.target.value)}
              placeholder="Exit"
              className="w-20 rounded border border-white/10 bg-black/40 px-2 py-1 text-xs"
            />
            <button
              onClick={() => onClose(trade.id, exitPrice)}
              className="rounded border border-white/10 px-2 py-1 text-xs text-zinc-300"
            >
              Close
            </button>
          </div>
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
        )}
      </td>
    </tr>
  );
}
