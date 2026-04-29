"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lock, Shield, TerminalSquare } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { analyzeToken } from "@/lib/api";
import { formatUsd, shortAddress } from "@/lib/format";
import { DEMO_TOKEN_ADDRESSES } from "@trenchflow/shared";
import { DemoBadge, GlassPanel, SectionHeading } from "@trenchflow/ui";
import type { TokenAnalysisReport } from "@trenchflow/types";

const modules = [
  "Universal CA Detector",
  "HumanFlow Index",
  "DevTrace",
  "Smart Wallet Radar",
  "Impulse Engine",
  "Transaction Decoder",
  "Paper Trading Replay",
  "Security Center"
] as const;

const oldFlow = ["copy CA", "paste", "check chart", "rush", "sign blind", "hope"];
const newFlow = ["detect", "decode", "verify", "simulate", "sign intentionally"];

export function LandingPage() {
  const { connected } = useWallet();
  const [address, setAddress] = useState(DEMO_TOKEN_ADDRESSES[0] ?? "");
  const [report, setReport] = useState<TokenAnalysisReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extensionVisualFeed = useMemo(
    () => [
      { label: "CA", value: report ? shortAddress(report.address) : "waiting", tone: "good" },
      { label: "HumanFlow", value: report ? `${report.humanFlow.score}` : "--", tone: "good" },
      { label: "DevRisk", value: report ? `${report.devRisk.score}` : "--", tone: "bad" },
      { label: "Hidden instruction", value: "none in sample", tone: "good" }
    ],
    [report]
  );

  const runDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeToken(address);
      setReport(result.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to analyze address");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-24 px-4 pb-24 pt-8 md:px-8">
      <header className="flex items-center justify-between rounded-full border border-white/10 bg-black/40 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2 text-sm text-zinc-300">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          TrenchFlow
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app" className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-black">
            Open terminal
          </Link>
          <a
            href="#security-manifesto"
            className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-100"
          >
            View security model
          </a>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
            Signal-to-execution layer for Solana trench traders
          </p>
          <h1 className="text-4xl font-semibold leading-tight md:text-6xl">Fast is not enough if you sign blind.</h1>
          <p className="max-w-2xl text-sm text-zinc-400 md:text-lg">
            TrenchFlow detects Solana contract addresses where alpha appears, decodes token risk, maps wallet behavior,
            and shows every transaction instruction before you sign.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black"
            >
              Open terminal <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#security-manifesto"
              className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-100"
            >
              View security model
            </a>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
          <GlassPanel className="space-y-3 bg-black/35">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">Live product visual</p>
              <DemoBadge />
            </div>
            <div className="rounded-xl border border-white/10 bg-black/50 p-3">
              <p className="mb-2 text-xs text-zinc-500">Extension side panel over X/Telegram feed</p>
              <div className="space-y-1.5 font-mono text-xs">
                {extensionVisualFeed.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between rounded-md border border-white/10 bg-black/40 px-2 py-1"
                  >
                    <span className="text-zinc-500">{row.label}</span>
                    <span
                      className={
                        row.tone === "good"
                          ? "text-emerald-300"
                          : row.tone === "bad"
                            ? "text-rose-300"
                            : "text-zinc-300"
                      }
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <button className="w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm text-zinc-200">
              Open terminal
            </button>
          </GlassPanel>
        </motion.div>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Workflow"
          title="Speed is useless if you sign blind."
          description="Old flow fragments risk checks. TrenchFlow keeps detection, decode, verification, and simulation inside one decision loop."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <GlassPanel>
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-rose-300">Old workflow</p>
            <div className="flex flex-wrap gap-2">
              {oldFlow.map((item) => (
                <span key={item} className="rounded-full border border-white/10 px-2 py-1 text-xs text-zinc-300">
                  {item}
                </span>
              ))}
            </div>
          </GlassPanel>
          <GlassPanel>
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-emerald-300">TrenchFlow workflow</p>
            <div className="flex flex-wrap gap-2">
              {newFlow.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-xs text-emerald-200"
                >
                  {item}
                </span>
              ))}
            </div>
          </GlassPanel>
        </div>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Modules"
          title="Find the signal, then prove it."
          description="Purpose-built modules with explicit security boundaries."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((item) => (
            <motion.div key={item} whileHover={{ y: -2 }} className="rounded-xl border border-white/10 bg-black/35 p-4">
              <p className="text-sm text-zinc-100">{item}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="security-manifesto" className="space-y-6">
        <SectionHeading
          eyebrow="Security manifesto"
          title="Decode the trade before the wallet popup."
          description="No hidden instructions. No mystery fees. Every risk branch surfaced before signature."
        />
        <GlassPanel>
          <ul className="grid gap-3 md:grid-cols-2">
            {[
              "No seed phrase collection",
              "No private key storage",
              "No hidden instructions",
              "No mystery fees",
              "Every route decoded",
              "Every fee shown",
              "Every risky instruction flagged",
              "Manual confirmation required for every execution"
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
          eyebrow="Interactive demo"
          title="Paste a CA. Get a decoded risk report."
          description="Demo mode is always labeled clearly."
        />
        <GlassPanel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="w-full flex-1 rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-sm text-zinc-100 outline-none md:w-auto"
            />
            <button
              onClick={runDemo}
              disabled={loading}
              className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black"
            >
              {loading ? "Analyzing..." : "Analyze"}
            </button>
            {report?.meta.demo ? <DemoBadge /> : null}
            {report ? (
              <span className="rounded-full border border-white/15 px-2 py-1 text-xs text-zinc-300">
                {report.meta.source} · {report.meta.confidence}
              </span>
            ) : null}
            {!connected ? (
              <span className="text-xs text-amber-300">Wallet disconnected — execution locked.</span>
            ) : null}
          </div>

          {error ? (
            <p className="rounded-md border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>
          ) : null}

          {report ? (
            <div className="grid gap-3 md:grid-cols-3">
              <Metric label="Token" value={`${report.tokenName} (${report.tokenSymbol})`} />
              <Metric label="HumanFlow" value={`${report.humanFlow.score} (${report.humanFlow.label})`} tone="good" />
              <Metric label="DevRisk" value={`${report.devRisk.score} (${report.devRisk.label})`} tone="bad" />
              <Metric label="Liquidity" value={formatUsd(report.metrics.liquidityUsd)} />
              <Metric label="Bundle concentration" value={`${report.metrics.bundleConcentration.toFixed(2)}%`} />
              <Metric label="Social velocity" value={report.metrics.socialVelocity.toFixed(2)} />
              <Metric label="Hidden instruction check" value="Use Security Center decoder" tone="good" />
              <Metric
                label="Caution"
                value={report.caution.level}
                tone={report.caution.level === "Low" ? "good" : "bad"}
              />
              <Metric label="Recommendation" value={report.caution.recommendation} />
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Use the prefilled CA or paste your own token address.</p>
          )}
        </GlassPanel>
      </section>

      <section className="space-y-6">
        <SectionHeading
          eyebrow="Extension trust"
          title="Permission scope is explicit."
          description="Optional permissions, site-by-site grants, pause scanner, and local-only audit log."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <GlassPanel className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-zinc-200">
              <Shield className="h-4 w-4 text-emerald-300" />
              Trust controls
            </div>
            {[
              "Optional host permissions",
              "Scan current tab once",
              "Pause scanner toggle",
              "Local audit log (domain + count + time)",
              "No page content storage"
            ].map((row) => (
              <p key={row} className="text-sm text-zinc-300">
                • {row}
              </p>
            ))}
          </GlassPanel>
          <GlassPanel className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-zinc-200">
              <TerminalSquare className="h-4 w-4 text-emerald-300" />
              Trading intent safety
            </div>
            <p className="text-sm text-zinc-400">
              All execution buttons in the web terminal are locked behind wallet connection and safety checks.
            </p>
            <p className="text-sm text-zinc-400">No auto-trades. No blind signatures.</p>
            <button className="rounded-md border border-white/15 px-3 py-2 text-sm text-zinc-100">
              Install extension
            </button>
          </GlassPanel>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-black/45 p-8 text-center shadow-glass">
        <p className="text-sm uppercase tracking-[0.22em] text-zinc-500">Final CTA</p>
        <h3 className="mt-2 text-3xl font-semibold">No hidden instructions. No mystery fees.</h3>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link href="/app" className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-black">
            Open the terminal
          </Link>
          <button className="rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-100">
            Install extension
          </button>
          <a href="#security-manifesto" className="rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-100">
            Read the security model
          </a>
        </div>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  tone = "neutral"
}: {
  label: string;
  value: string;
  tone?: "neutral" | "good" | "bad";
}) {
  return (
    <div className="rounded-lg border border-white/8 bg-black/40 p-3">
      <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">{label}</p>
      <p
        className={
          tone === "good"
            ? "text-sm text-emerald-300"
            : tone === "bad"
              ? "text-sm text-rose-300"
              : "text-sm text-zinc-200"
        }
      >
        {value}
      </p>
    </div>
  );
}
