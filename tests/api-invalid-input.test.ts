import { buildServer } from "../apps/api/src/server";
import type { AppEnv } from "../apps/api/src/config/env";

const env: AppEnv = {
  NODE_ENV: "test",
  API_PORT: 4001,
  API_HOST: "0.0.0.0",
  API_BASE_URL: "http://localhost:4001",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  CORS_ORIGINS: "http://localhost:3000",
  DATABASE_URL: undefined,
  REDIS_URL: undefined,
  DEXSCREENER_ENABLED: false,
  BIRDEYE_API_KEY: undefined,
  SOLANA_RPC_URL: undefined,
  HELIUS_API_KEY: undefined,
  SHYFT_API_KEY: undefined,
  corsOriginsList: ["http://localhost:3000"],
  isDatabaseConfigured: false
};

describe("API input validation", () => {
  it("rejects invalid analyze token requests", async () => {
    const server = await buildServer(env);
    const response = await server.inject({
      method: "GET",
      url: "/api/analyze-token?address=invalid"
    });

    expect(response.statusCode).toBe(400);
    await server.close();
  });
});
