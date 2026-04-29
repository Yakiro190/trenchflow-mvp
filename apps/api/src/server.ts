import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { z } from "zod";
import { buildDemoDevTrace, DEMO_WALLET_RADAR } from "@trenchflow/shared";
import { decodeTransactionInstructions, simulateTransactionPlaceholder, validateSolanaAddress } from "@trenchflow/solana";
import type { ApiEnvelope, PaperTrade, WatchlistItem } from "@trenchflow/types";
import { buildTokenAnalysis } from "./lib/analyze.js";

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true,
  methods: ["GET", "POST", "OPTIONS"]
});

await app.register(rateLimit, {
  max: 120,
  timeWindow: "1 minute"
});

const watchlistStore: WatchlistItem[] = [];
const paperTradeStore: PaperTrade[] = [];

const analyzeQuerySchema = z.object({ address: z.string().trim().min(32).max(44) });
const walletParamSchema = z.object({ address: z.string().trim().min(32).max(44) });
const devParamSchema = z.object({ wallet: z.string().trim().min(32).max(44) });

app.get("/health", async () => ({ ok: true, service: "trenchflow-api" }));

app.get("/api/analyze-token", async (request, reply) => {
  const parsed = analyzeQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    reply.code(400);
    return {
      ok: false,
      error: "Invalid address"
    };
  }

  const { address } = parsed.data;
  const valid = validateSolanaAddress(address);
  if (!valid.valid) {
    reply.code(400);
    return { ok: false, error: valid.reason };
  }

  // TODO: Replace with live data ingest from Birdeye/DexScreener/Jupiter when keys are available.
  const report = buildTokenAnalysis(address);

  const payload: ApiEnvelope<typeof report> = {
    ok: true,
    demo: true,
    data: report
  };

  return payload;
});

app.get("/api/wallet/:address", async (request, reply) => {
  const parsed = walletParamSchema.safeParse(request.params);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: "Invalid wallet address" };
  }

  const valid = validateSolanaAddress(parsed.data.address);
  if (!valid.valid) {
    reply.code(400);
    return { ok: false, error: valid.reason };
  }

  return {
    ok: true,
    demo: true,
    data: {
      address: parsed.data.address,
      tracked: true,
      rows: DEMO_WALLET_RADAR
    }
  };
});

app.get("/api/devtrace/:wallet", async (request, reply) => {
  const parsed = devParamSchema.safeParse(request.params);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: "Invalid dev wallet" };
  }

  const valid = validateSolanaAddress(parsed.data.wallet);
  if (!valid.valid) {
    reply.code(400);
    return { ok: false, error: valid.reason };
  }

  return {
    ok: true,
    demo: true,
    data: buildDemoDevTrace(parsed.data.wallet)
  };
});

app.post("/api/watchlist", async (request, reply) => {
  const schema = z.object({
    tokenAddress: z.string().trim().min(32).max(44),
    tokenName: z.string().trim().min(1).max(64),
    tokenSymbol: z.string().trim().min(1).max(16),
    humanFlowScore: z.number().min(0).max(100),
    devRiskScore: z.number().min(0).max(100),
    lastSignal: z.string().trim().min(1).max(120)
  });

  const parsed = schema.safeParse(request.body);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: parsed.error.flatten() };
  }

  const valid = validateSolanaAddress(parsed.data.tokenAddress);
  if (!valid.valid) {
    reply.code(400);
    return { ok: false, error: valid.reason };
  }

  const item: WatchlistItem = {
    id: `wl-${Date.now()}`,
    tokenAddress: parsed.data.tokenAddress,
    tokenName: parsed.data.tokenName,
    tokenSymbol: parsed.data.tokenSymbol,
    priceUsd: 0,
    humanFlowScore: parsed.data.humanFlowScore,
    devRiskScore: parsed.data.devRiskScore,
    lastSignal: parsed.data.lastSignal,
    createdAt: new Date().toISOString()
  };

  watchlistStore.unshift(item);

  // TODO: Persist with Prisma WatchlistItem model when auth/user context is active.
  return {
    ok: true,
    demo: true,
    data: item
  };
});

app.post("/api/paper-trade", async (request, reply) => {
  const schema = z.object({
    tokenAddress: z.string().trim().min(32).max(44),
    tokenSymbol: z.string().trim().min(1).max(16),
    side: z.enum(["buy", "sell"]),
    entryPrice: z.number().positive(),
    sizeUsd: z.number().positive(),
    note: z.string().max(300).optional()
  });

  const parsed = schema.safeParse(request.body);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: parsed.error.flatten() };
  }

  const valid = validateSolanaAddress(parsed.data.tokenAddress);
  if (!valid.valid) {
    reply.code(400);
    return { ok: false, error: valid.reason };
  }

  const trade: PaperTrade = {
    id: `pt-${Date.now()}`,
    tokenAddress: parsed.data.tokenAddress,
    tokenSymbol: parsed.data.tokenSymbol,
    side: parsed.data.side,
    entryPrice: parsed.data.entryPrice,
    sizeUsd: parsed.data.sizeUsd,
    note: parsed.data.note,
    createdAt: new Date().toISOString()
  };

  paperTradeStore.unshift(trade);

  // TODO: Persist with Prisma PaperTrade model when auth/user context is active.
  return {
    ok: true,
    demo: true,
    data: trade
  };
});

app.post("/api/decode-transaction", async (request, reply) => {
  const schema = z.object({
    routeHint: z.string().optional(),
    expectedRoute: z.string().optional(),
    platformFeeReceiver: z.string().optional(),
    instructions: z
      .array(
        z.object({
          programId: z.string().min(1),
          name: z.string().optional(),
          summary: z.string().optional(),
          explained: z.boolean().optional(),
          params: z.record(z.unknown()).optional()
        })
      )
      .min(1)
  });

  const parsed = schema.safeParse(request.body);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: parsed.error.flatten() };
  }

  return {
    ok: true,
    demo: true,
    data: decodeTransactionInstructions({
      ...parsed.data,
      networkFeeLamports: 5000,
      priorityFeeLamports: 2500,
      platformFeeLamports: 0
    })
  };
});

app.get("/api/simulate/:address", async (request, reply) => {
  const parsed = walletParamSchema.safeParse(request.params);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: "Invalid address" };
  }

  return {
    ok: true,
    demo: true,
    data: simulateTransactionPlaceholder(parsed.data.address)
  };
});

const port = Number(process.env.API_PORT ?? 4001);
const host = process.env.API_HOST ?? "0.0.0.0";

app
  .listen({ port, host })
  .then(() => {
    app.log.info(`TrenchFlow API running on http://${host}:${port}`);
  })
  .catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
