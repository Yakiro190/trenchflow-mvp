"use client";

import type { PropsWithChildren, ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "./utils";

export function GlassPanel({ className, children }: PropsWithChildren<{ className?: string }>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md",
        "shadow-[0_0_0_1px_rgba(255,255,255,0.03),0_20px_80px_-30px_rgba(0,0,0,0.8)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-3">
      <p className="text-xs uppercase tracking-[0.22em] text-emerald-400/90">{eyebrow}</p>
      <h2 className="text-2xl font-semibold tracking-tight text-zinc-100 md:text-4xl">{title}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-zinc-400 md:text-base">{description}</p>
    </div>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-200",
        className
      )}
    >
      Demo Mode
    </span>
  );
}

export function StatusPill({
  status,
  className
}: {
  status: "connected" | "disconnected" | "warning";
  className?: string;
}) {
  const styles = {
    connected: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    disconnected: "border-zinc-500/30 bg-zinc-500/10 text-zinc-300",
    warning: "border-rose-400/30 bg-rose-400/10 text-rose-300"
  } as const;

  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs", styles[status], className)}>
      {status}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  sub,
  trend
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  trend?: "up" | "down" | "neutral";
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="rounded-xl border border-white/8 bg-black/30 p-3"
    >
      <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">{label}</p>
      <div className="mt-1 flex items-end justify-between">
        <p className="text-xl font-semibold text-zinc-100">{value}</p>
        {trend ? <Trend trend={trend} /> : null}
      </div>
      {sub ? <p className="mt-1 text-xs text-zinc-400">{sub}</p> : null}
    </motion.div>
  );
}

function Trend({ trend }: { trend: "up" | "down" | "neutral" }) {
  if (trend === "neutral") return <span className="text-xs text-zinc-400">flat</span>;
  return (
    <span className={cn("text-xs font-medium", trend === "up" ? "text-emerald-300" : "text-rose-300")}>{trend}</span>
  );
}

export function SkeletonLine({ className }: { className?: string }) {
  return <div className={cn("h-3 animate-pulse rounded bg-zinc-700/40", className)} />;
}

export function TerminalFeed({
  rows
}: {
  rows: Array<{ label: string; value: string; tone?: "good" | "bad" | "neutral" }>;
}) {
  return (
    <div className="font-mono text-xs leading-6">
      {rows.map((row) => (
        <div
          key={`${row.label}-${row.value}`}
          className="grid grid-cols-[140px_1fr] gap-2 border-b border-white/5 py-1 last:border-none"
        >
          <span className="text-zinc-500">{row.label}</span>
          <span
            className={cn(
              row.tone === "good" && "text-emerald-300",
              row.tone === "bad" && "text-rose-300",
              (!row.tone || row.tone === "neutral") && "text-zinc-300"
            )}
          >
            {row.value}
          </span>
        </div>
      ))}
    </div>
  );
}
