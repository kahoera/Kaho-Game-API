import dotenv from 'dotenv';
import { resolve } from 'node:path';
import { z } from 'zod';

dotenv.config({ path: resolve(process.cwd(), '../../.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters.'),
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
  COOKIE_NAME: z.string().default('kaho_session'),
  ADMIN_EMAIL: z.string().email().optional().or(z.literal('')),
  ADMIN_PASSWORD: z.string().min(12).optional().or(z.literal('')),
  STEAM_API_KEY: z.string().optional().or(z.literal('')),
  RIOT_API_KEY: z.string().optional().or(z.literal('')),
  FACEIT_API_KEY: z.string().optional().or(z.literal('')),
  PUBG_API_KEY: z.string().optional().or(z.literal('')),
  BUNGIE_API_KEY: z.string().optional().or(z.literal(''))
});

export type AppEnv = z.infer<typeof schema>;

let cachedEnv: AppEnv | undefined;

/**
 * Parse secrets and runtime configuration only when a server request or the
 * standalone API process initializes. Next.js imports route modules during
 * build-time page-data collection, when production secrets are not available.
 */
export function getEnv(): AppEnv {
  cachedEnv ??= schema.parse(process.env);
  return cachedEnv;
}
