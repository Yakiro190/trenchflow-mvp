import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().default(4001),
  API_HOST: z.string().default("0.0.0.0"),
  API_BASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  DEXSCREENER_ENABLED: z
    .string()
    .optional()
    .transform((value) => value === "1" || value === "true"),
  BIRDEYE_API_KEY: z.string().optional(),
  SOLANA_RPC_URL: z.string().optional(),
  HELIUS_API_KEY: z.string().optional(),
  SHYFT_API_KEY: z.string().optional()
});

export type AppEnv = z.infer<typeof envSchema> & {
  corsOriginsList: string[];
  isDatabaseConfigured: boolean;
};

export function readEnv(): AppEnv {
  const parsed = envSchema.parse(process.env);

  return {
    ...parsed,
    corsOriginsList: parsed.CORS_ORIGINS.split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    isDatabaseConfigured: Boolean(parsed.DATABASE_URL)
  };
}
