import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { buildDemoDevTrace, DEMO_WALLET_RADAR } from "@trenchflow/shared";
import {
  decodeSerializedTransaction,
  decodeTransactionInstructions,
  simulateTransactionPlaceholder,
  validateSolanaAddress
} from "@trenchflow/solana";
import type { ApiEnvelope, PaperTrade, WatchlistItem } from "@trenchflow/types";
import { type AppEnv } from "./config/env.js";
import { getDatabaseHealth, getPrismaClient } from "./db/prisma.js";
import { createDecodedTransactionRepository } from "./repositories/decoded-transaction-repository.js";
import { createPaperTradeRepository } from "./repositories/paper-trade-repository.js";
import { createTokenReportRepository } from "./repositories/token-report-repository.js";
import { createWatchlistRepository } from "./repositories/watchlist-repository.js";
import { analyzeTokenAddress } from "./services/analysis-service.js";

const DEFAULT_USER_ID = "demo-user";

function respondError<T>(
  reply: { code: (statusCode: number) => unknown },
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  reply.code(status);
  const payload: ApiEnvelope<T> = {
    ok: false,
    demo: true,
    data: null as T,
    error: {
      code,
      message,
      details
    }
  };
  return payload;
}

const analyzeQuerySchema = z.object({ address: z.string().trim().min(32).max(44) });
const walletParamSchema = z.object({ address: z.string().trim().min(32).max(44) });
const devParamSchema = z.object({ wallet: z.string().trim().min(32).max(44) });

const watchlistBodySchema = z.object({
  tokenAddress: z.string().trim().min(32).max(44),
  tokenName: z.string().trim().min(1).max(64),
  tokenSymbol: z.string().trim().min(1).max(16),
  humanFlowScore: z.number().min(0).max(100),
  devRiskScore: z.number().min(0).max(100),
  lastSignal: z.string().trim().min(1).max(120),
  notes: z.string().max(300).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).optional()
});

const paperTradeBodySchema = z.object({
  tokenAddress: z.string().trim().min(32).max(44),
  tokenSymbol: z.string().trim().min(1).max(16),
  side: z.enum(["buy", "sell"]),
  entryPrice: z.number().positive(),
  sizeUsd: z.number().positive(),
  note: z.string().max(300).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).optional(),
  strategyPresetTested: z.string().max(80).optional()
});

const decodeBodySchema = z.object({
  serialized: z.string().optional(),
  transactionJson: z.record(z.unknown()).optional(),
  routeHint: z.string().optional(),
  expectedRoute: z.string().optional(),
  platformFeeReceiver: z.string().optional(),
  expectedPlatformFeeReceiver: z.string().optional(),
  slippageBps: z.number().int().nonnegative().optional(),
  maxSlippageBps: z.number().int().positive().optional(),
  maxPriorityFeeLamports: z.number().int().nonnegative().optional(),
  instructions: z
    .array(
      z.object({
        programId: z.string().min(1),
        name: z.string().optional(),
        summary: z.string().optional(),
        explained: z.boolean().optional(),
        params: z.record(z.unknown()).optional(),
        accounts: z
          .array(
            z.object({
              pubkey: z.string(),
              isSigner: z.boolean().default(false),
              isWritable: z.boolean().default(false)
            })
          )
          .optional()
      })
    )
    .optional()
});

export async function buildServer(env: AppEnv): Promise<FastifyInstance> {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: env.NODE_ENV === "production" ? env.corsOriginsList : true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
  });

  await app.register(rateLimit, {
    max: env.NODE_ENV === "production" ? 90 : 240,
    timeWindow: "1 minute"
  });

  const prisma = env.isDatabaseConfigured ? getPrismaClient() : undefined;

  const watchlistRepo = createWatchlistRepository({ enableDatabase: env.isDatabaseConfigured, prisma });
  const paperTradeRepo = createPaperTradeRepository({ enableDatabase: env.isDatabaseConfigured, prisma });
  const tokenReportRepo = createTokenReportRepository({ enableDatabase: env.isDatabaseConfigured, prisma });
  const decodedTxRepo = createDecodedTransactionRepository({ enableDatabase: env.isDatabaseConfigured, prisma });

  app.get("/health", async () => {
    const db = await getDatabaseHealth(env.isDatabaseConfigured);

    return {
      ok: true,
      service: "trenchflow-api",
      now: new Date().toISOString(),
      dependencies: {
        database: db,
        redis: {
          enabled: Boolean(env.REDIS_URL),
          ok: !env.REDIS_URL,
          message: env.REDIS_URL ? "Redis health check placeholder." : "REDIS_URL not configured."
        },
        marketData: {
          dexscreenerEnabled: Boolean(env.DEXSCREENER_ENABLED),
          birdeyeConfigured: Boolean(env.BIRDEYE_API_KEY),
          solanaRpcConfigured: Boolean(env.SOLANA_RPC_URL)
        }
      }
    };
  });

  app.get("/api/docs", async () => {
    return {
      openapi: "3.0.0",
      info: {
        title: "TrenchFlow API",
        version: "0.2.0"
      },
      paths: {
        "/api/analyze-token": { get: { summary: "Analyze token by address" } },
        "/api/wallet/{address}": { get: { summary: "Wallet radar row lookup" } },
        "/api/devtrace/{wallet}": { get: { summary: "Dev trace report" } },
        "/api/watchlist": { post: { summary: "Add watchlist item" } },
        "/api/paper-trade": { post: { summary: "Create paper trade" } },
        "/api/decode-transaction": { post: { summary: "Decode serialized transaction" } },
        "/api/auth/session-placeholder": { get: { summary: "SIWS design placeholder" } }
      }
    };
  });

  app.get("/api/auth/session-placeholder", async () => {
    return {
      ok: true,
      data: {
        implemented: false,
        mode: "placeholder",
        design: {
          scheme: "SIWS (Sign-In With Solana)",
          flow: [
            "Client requests challenge nonce",
            "Wallet signs challenge",
            "Server verifies signature and origin",
            "Server issues short-lived session token"
          ],
          note: "Not implemented in this prototype. No fake login is exposed."
        }
      }
    };
  });

  app.get("/api/analyze-token", async (request, reply) => {
    const parsed = analyzeQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_INPUT", "Invalid address query", parsed.error.flatten());
    }

    const { address } = parsed.data;
    const valid = validateSolanaAddress(address);
    if (!valid.valid) {
      return respondError(reply, 400, "INVALID_ADDRESS", valid.reason ?? "Invalid Solana address");
    }

    try {
      const report = await analyzeTokenAddress(address, env);
      await tokenReportRepo.save(report);

      const payload: ApiEnvelope<typeof report> = {
        ok: true,
        demo: report.meta.demo,
        data: report
      };
      return payload;
    } catch (error) {
      const fallback = await tokenReportRepo.getLatest(address);
      if (fallback) {
        return {
          ok: true,
          demo: fallback.meta.demo,
          data: fallback
        };
      }

      return respondError(
        reply,
        502,
        "ANALYZE_FAILED",
        "Token analysis failed",
        error instanceof Error ? error.message : error
      );
    }
  });

  app.get("/api/wallet/:address", async (request, reply) => {
    const parsed = walletParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_WALLET", "Invalid wallet address", parsed.error.flatten());
    }

    const valid = validateSolanaAddress(parsed.data.address);
    if (!valid.valid) {
      return respondError(reply, 400, "INVALID_WALLET", valid.reason ?? "Invalid wallet address");
    }

    return {
      ok: true,
      demo: true,
      data: {
        address: parsed.data.address,
        tracked: true,
        rows: DEMO_WALLET_RADAR,
        source: "demo",
        fetchedAt: new Date().toISOString(),
        confidence: "low",
        stale: false
      }
    };
  });

  app.get("/api/devtrace/:wallet", async (request, reply) => {
    const parsed = devParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_DEV_WALLET", "Invalid dev wallet", parsed.error.flatten());
    }

    const valid = validateSolanaAddress(parsed.data.wallet);
    if (!valid.valid) {
      return respondError(reply, 400, "INVALID_DEV_WALLET", valid.reason ?? "Invalid dev wallet");
    }

    const report = buildDemoDevTrace(parsed.data.wallet);

    return {
      ok: true,
      demo: report.meta.demo,
      data: report
    };
  });

  app.get("/api/watchlist", async () => {
    const data = await watchlistRepo.list(DEFAULT_USER_ID);
    return {
      ok: true,
      demo: !env.isDatabaseConfigured,
      data
    };
  });

  app.post("/api/watchlist", async (request, reply) => {
    const parsed = watchlistBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_INPUT", "Invalid watchlist payload", parsed.error.flatten());
    }

    const valid = validateSolanaAddress(parsed.data.tokenAddress);
    if (!valid.valid) {
      return respondError(reply, 400, "INVALID_ADDRESS", valid.reason ?? "Invalid token address");
    }

    const now = new Date().toISOString();
    const item: WatchlistItem = {
      id: `wl-${Date.now()}`,
      tokenAddress: parsed.data.tokenAddress,
      tokenName: parsed.data.tokenName,
      tokenSymbol: parsed.data.tokenSymbol,
      priceUsd: 0,
      humanFlowScore: parsed.data.humanFlowScore,
      devRiskScore: parsed.data.devRiskScore,
      lastSignal: parsed.data.lastSignal,
      notes: parsed.data.notes,
      tags: parsed.data.tags,
      lastCheckedAt: now,
      createdAt: now,
      updatedAt: now
    };

    const stored = await watchlistRepo.add(DEFAULT_USER_ID, item);

    return {
      ok: true,
      demo: !env.isDatabaseConfigured,
      data: stored
    };
  });

  app.post("/api/paper-trade", async (request, reply) => {
    const parsed = paperTradeBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_INPUT", "Invalid paper trade payload", parsed.error.flatten());
    }

    const valid = validateSolanaAddress(parsed.data.tokenAddress);
    if (!valid.valid) {
      return respondError(reply, 400, "INVALID_ADDRESS", valid.reason ?? "Invalid token address");
    }

    const trade: PaperTrade = {
      id: `pt-${Date.now()}`,
      tokenAddress: parsed.data.tokenAddress,
      tokenSymbol: parsed.data.tokenSymbol,
      side: parsed.data.side,
      entryPrice: parsed.data.entryPrice,
      sizeUsd: parsed.data.sizeUsd,
      note: parsed.data.note,
      tags: parsed.data.tags,
      strategyPresetTested: parsed.data.strategyPresetTested,
      createdAt: new Date().toISOString()
    };

    const stored = await paperTradeRepo.create(DEFAULT_USER_ID, trade);

    return {
      ok: true,
      demo: !env.isDatabaseConfigured,
      data: stored
    };
  });

  app.post("/api/decode-transaction", async (request, reply) => {
    const parsed = decodeBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_INPUT", "Invalid decode payload", parsed.error.flatten());
    }

    const body = parsed.data;

    const report =
      body.serialized || body.transactionJson
        ? decodeSerializedTransaction({
            transaction: body.serialized ?? body.transactionJson ?? "",
            routeHint: body.routeHint,
            expectedRoute: body.expectedRoute,
            expectedPlatformFeeReceiver: body.expectedPlatformFeeReceiver,
            slippageBps: body.slippageBps,
            maxSlippageBps: body.maxSlippageBps,
            maxPriorityFeeLamports: body.maxPriorityFeeLamports,
            meta: { source: "unknown", demo: true, confidence: "low" }
          })
        : decodeTransactionInstructions({
            routeHint: body.routeHint,
            expectedRoute: body.expectedRoute,
            platformFeeReceiver: body.platformFeeReceiver,
            slippageBps: body.slippageBps,
            maxSlippageBps: body.maxSlippageBps,
            maxPriorityFeeLamports: body.maxPriorityFeeLamports,
            priorityFeeLamports: 2500,
            networkFeeLamports: 5000,
            platformFeeLamports: 0,
            instructions: body.instructions ?? []
          });

    await decodedTxRepo.save(report);

    return {
      ok: true,
      demo: report.meta.demo,
      data: report
    };
  });

  app.get("/api/simulate/:address", async (request, reply) => {
    const parsed = walletParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return respondError(reply, 400, "INVALID_ADDRESS", "Invalid address", parsed.error.flatten());
    }

    return {
      ok: true,
      demo: true,
      data: simulateTransactionPlaceholder(parsed.data.address)
    };
  });

  return app;
}
