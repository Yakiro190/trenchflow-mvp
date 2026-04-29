"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Copy, Lock, Radar, ShieldAlert, TerminalSquare } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { analyzeToken } from "@/lib/api";
import { formatPct, formatUsd, shortAddress } from "@/lib/format";
import { DEMO_TOKEN_ADDRESSES } from "@trenchflow/shared";
import { DemoBadge, GlassPanel, SectionHeading } from "@trenchflow/ui";
import type { TokenAnalysisReport } from "@trenchflow/types";

const moduleCards = [
  "Universal CA Detector",
  "HumanFlow Index",
  "DevTrace",
  "Smart Wallet Radar",
  "Impulse Engine",
  "Transaction Decoder",
  "Execution Presets",
  "Paper Trading Replay"
];

const oldFlow = [
  "See CA on X",
  "Copy it",
  "Open terminal",
  "Paste",
  "Check chart",
  "Check holders",
  "Check dev",
  "Set slippage",
  "Sign blindly",
  "Hope"
];

const newFlow = [
  "CA detected instantly",
  "Risk decoded",
  "Wallet clusters mapped",
  "Transaction simulated",
  "User signs only after seeing every instruction"
];

const comparisonRows = [
  {
    metric: "CA detection",
    generic: "Manual copy/paste",
    trenchflow: "Live detection across page context"
  },
  {
    metric: "Risk reasoning",
    generic: "Basic chart and holders",
    trenchflow: "HumanFlow + DevRisk + caution logic"
  },
  {
    metric: "Pre-sign transparency",
    generic: "Wallet popup only",
    trenchflow: "Instruction-level decode before signing"
  },
  {
    metric: "Paper mode",
    generic: "Usually absent",
    trenchflow: "Replay and preset testing built in"
  },
  {
    metric: "Wallet intelligence",
    generic: "Single wallet lookups",
    trenchflow: "Cluster context and dev-link risk flags"
  }
];

export function LandingPage() {
  const { connected } = useWallet();
  const [address, setAddress] = useState(DEMO_TOKEN_ADDRESSES[0] ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<TokenAnalysisReport | null>(null);

  const quickFeed = useMemo(
    () => [
      { label: "Signal", value: "CA detected from X thread", tone: "good" as const },
      { label: "Address", value: shortAddress(address), tone: "neutral" as const },
      { label: "HumanFlow", value: report ? `${report.humanFlow.score}/100` : "waiting", tone: "good" as const },
      { label: "DevTrace", value: report ? `${report.devRisk.score}/100` : "waiting", tone: "bad" as const },
      { label: "Decoder", value: "2 instructions explained", tone: "good" as const }
    ],
    [address, report]
  );

  const runAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeToken(address);
      setReport(result.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to analyze token");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-24 px-4 pb-24 pt-8 md:px-8">
      <header className="flex items-center justify-between rounded-full border border-white/10 bg-black/40 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2 text-sm">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-mono tracking-wide text-zinc-300">TrenchFlow</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app" className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-200 hover:border-emerald-300/50 hover:text-emerald-200">
            Open demo terminal
          </Link>
          <a href="#security-model" className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-medium text-black hover:bg-emerald-300">
            View security model
          </a>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">The signal-to-execution layer for Solana trench traders</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-zinc-100 md:text-6xl">
            Trade from the places alpha actually appears.
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400 md:text-lg">
            TrenchFlow detects Solana contract addresses across X, Telegram, Discord, and trading terminals, then turns them into decoded risk reports and execution-ready trades.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/app" className="inline-flex items-center gap-2 rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-300">
              Open demo terminal <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#security-model" className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-200 hover:border-emerald-300/50">
              View security model
            </a>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
          <GlassPanel className="h-full space-y-3 bg-black/35">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs text-zinc-500">Live side panel</p>
              <DemoBadge />
            </div>
            <div className="grid gap-2">
              {quickFeed.map((row) => (
                <div key={row.label} className="grid grid-cols-[96px_1fr] rounded-lg border border-white/5 bg-black/40 px-2 py-1.5 font-mono text-xs">
                  <span className="text-zinc-500">{row.label}</span>
                  <span className={row.tone === "good" ? "text-emerald-300" : row.tone === "bad" ? "text-rose-300" : "text-zinc-300"}>{row.value}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-white/5 bg-black/50 p-2">
                <p className="text-[10px] uppercase text-zinc-500">HumanFlow</p>
                <p className="text-lg font-semibold text-emerald-300">{report?.humanFlow.score ?? "--"}</p>
              </div>
              <div className="rounded-lg border border-white/5 bg-black/50 p-2">
                <p className="text-[10px] uppercase text-zinc-500">DevTrace</p>
                <p className="text-lg font-semibold text-rose-300">{report?.devRisk.score ?? "--"}</p>
              </div>
            </div>
            <div className="rounded-lg border border-white/5 bg-black/40 p-2 text-xs text-zinc-400">Quick buy presets are locked until wallet connection.</div>
          </GlassPanel>
        </motion.div>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Workflow"
          title="Speed is useless if you sign blind."
          description="Old flow burns time and leaves risk checks fragmented. TrenchFlow keeps detection, risk, decode, and execution in one loop."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <GlassPanel>
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-rose-300">Old workflow</p>
            <ol className="space-y-1 text-sm text-zinc-400">
              {oldFlow.map((step, idx) => (
                <li key={step} className="flex gap-2">
                  <span className="text-zinc-500">{idx + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </GlassPanel>
          <GlassPanel>
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-emerald-300">TrenchFlow workflow</p>
            <ol className="space-y-1 text-sm text-zinc-300">
              {newFlow.map((step, idx) => (
                <li key={step} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-300" />
                  <span>
                    {idx + 1}. {step}
                  </span>
                </li>
              ))}
            </ol>
          </GlassPanel>
        </div>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Modules"
          title="Find the signal, then prove it."
          description="Each module is focused, deterministic in demo mode, and ready for adapter-based live upgrades."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {moduleCards.map((card) => (
            <motion.div key={card} whileHover={{ y: -2 }} className="rounded-xl border border-white/10 bg-black/35 p-4">
              <p className="text-sm text-zinc-100">{card}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="security-model" className="space-y-6">
        <SectionHeading
          eyebrow="Security manifesto"
          title="Decode the trade before the wallet popup."
          description="No blind signatures. No hidden behavior. Every risky branch is surfaced before the user confirms."
        />
        <GlassPanel>
          <ul className="grid gap-3 md:grid-cols-2">
            {[
              "No seed phrase collection",
              "No private key storage",
              "No hidden instructions",
              "Every fee displayed",
              "Every transaction decoded before signature",
              "Simulation before execution",
              "Minimal extension permissions",
              "Open transaction parser module"
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm text-zinc-300">
                <Lock className="h-4 w-4 text-emerald-300" />
                {item}
              </li>
            ))}
          </ul>
        </GlassPanel>
      </section>

      <section className="space-y-5">
        <SectionHeading
          eyebrow="Live demo terminal preview"
          title="Paste a contract. See risk context immediately."
          description="When API keys are missing, TrenchFlow clearly marks demo analysis so you know what is synthetic."
        />
        <GlassPanel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Paste Solana token address"
              className="w-full flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-emerald-300/50 md:w-auto"
            />
            <button
              onClick={runAnalyze}
              disabled={loading}
              className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
            >
              {loading ? "Analyzing..." : "Analyze"}
            </button>
            {!connected ? <span className="text-xs text-amber-300">Wallet disconnected — buy presets disabled.</span> : null}
            {report?.demo ? <DemoBadge /> : null}
          </div>

          {error ? <p className="rounded-md border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{error}</p> : null}

          {report ? (
            <div className="grid gap-3 md:grid-cols-3">
              <Metric label="HumanFlow score" value={`${report.humanFlow.score} (${report.humanFlow.label})`} tone="good" />
              <Metric label="DevRisk score" value={`${report.devRisk.score} (${report.devRisk.label})`} tone="bad" />
              <Metric label="Bundle concentration" value={formatPct(report.metrics.bundleConcentration)} />
              <Metric label="Liquidity" value={formatUsd(report.metrics.liquidityUsd)} />
              <Metric label="Top holder concentration" value={formatPct(report.metrics.holdersConcentrationTop10)} />
              <Metric label="Smart wallet overlap" value={formatPct(report.metrics.smartWalletOverlap * 100)} />
              <Metric label="Fresh wallet swarm warning" value={report.metrics.freshWalletSwarmWarning ? "Yes" : "No"} tone={report.metrics.freshWalletSwarmWarning ? "bad" : "good"} />
              <Metric label="Social velocity" value={report.metrics.socialVelocity.toFixed(2)} />
              <Metric label="Recommended caution" value={`${report.caution.level} — ${report.caution.recommendation}`} tone={report.caution.level === "Low" ? "good" : "bad"} />
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No report yet. Try the prefilled demo contract.</p>
          )}

          <div className="grid gap-2 md:grid-cols-4">
            {["Buy 0.5 SOL", "Buy 1 SOL", "Buy 2 SOL", "Sell 50%"].map((preset) => (
              <button
                key={preset}
                disabled={!connected}
                className="rounded-md border border-white/10 bg-black/45 px-3 py-2 text-xs text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
              >
                {preset}
              </button>
            ))}
          </div>
        </GlassPanel>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Extension preview"
          title="Detect on-page. Move to execution in one click."
          description="The side panel reads visible page content, highlights candidate Solana addresses, then opens compact risk view and decoder actions."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <GlassPanel className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Side panel actions</p>
            {[
              "Detects CA on current page",
              "Opens compact risk view",
              "Shows buy/sell presets",
              "Shows transaction decoder",
              "Open full terminal"
            ].map((row) => (
              <p key={row} className="text-sm text-zinc-300">
                • {row}
              </p>
            ))}
          </GlassPanel>
          <GlassPanel className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-zinc-200">
              <TerminalSquare className="h-4 w-4 text-emerald-300" />
              Permission rationale
            </div>
            <p className="text-sm text-zinc-400">Uses active tab + scripting to scan visible text for base58 candidate addresses. No seed phrase fields are read, no auto-trades are executed.</p>
            <div className="grid grid-cols-2 gap-2">
              <ActionBadge label="Analyze" icon={<Radar className="h-3.5 w-3.5" />} />
              <ActionBadge label="Open Terminal" icon={<ArrowRight className="h-3.5 w-3.5" />} />
              <ActionBadge label="Copy CA" icon={<Copy className="h-3.5 w-3.5" />} />
              <ActionBadge label="Add Watchlist" icon={<ShieldAlert className="h-3.5 w-3.5" />} />
            </div>
          </GlassPanel>
        </div>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Comparison"
          title="Most tools optimize clicks. TrenchFlow optimizes decisions."
          description="No name-dropping. Just execution truth."
        />
        <GlassPanel className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-zinc-500">
                <th className="px-3 py-2">Capability</th>
                <th className="px-3 py-2">Generic tools</th>
                <th className="px-3 py-2">TrenchFlow</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) => (
                <tr key={row.metric} className="border-b border-white/5 last:border-none">
                  <td className="px-3 py-2 text-zinc-200">{row.metric}</td>
                  <td className="px-3 py-2 text-zinc-400">{row.generic}</td>
                  <td className="px-3 py-2 text-emerald-200">{row.trenchflow}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassPanel>
      </section>

      <section className="rounded-2xl border border-white/10 bg-black/45 p-8 text-center shadow-glass">
        <p className="text-sm uppercase tracking-[0.22em] text-zinc-500">Final call</p>
        <h3 className="mt-2 text-3xl font-semibold">No hidden instructions. No mystery fees.</h3>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black">Install the verified extension</button>
          <Link href="/app" className="rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-100">
            Launch web terminal
          </Link>
          <a href="#security-model" className="rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-100">
            Read security model
          </a>
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "good" | "bad" }) {
  return (
    <div className="rounded-lg border border-white/8 bg-black/40 p-3">
      <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">{label}</p>
      <p className={tone === "good" ? "text-sm text-emerald-300" : tone === "bad" ? "text-sm text-rose-300" : "text-sm text-zinc-200"}>{value}</p>
    </div>
  );
}

function ActionBadge({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-white/10 bg-black/45 px-2 py-1 text-xs text-zinc-300">
      {icon}
      {label}
    </div>
  );
}
