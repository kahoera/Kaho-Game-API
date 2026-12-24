import type { NextConfig } from 'next';
import dotenv from 'dotenv';
import { resolve } from 'node:path';

dotenv.config({ path: resolve(process.cwd(), '../../.env') });

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The Vercel project root is apps/web, while API source and Prisma schema live in apps/api.
  outputFileTracingRoot: resolve(process.cwd(), '../..'),
  serverExternalPackages: [
    '@prisma/client',
    '@prisma/engines',
    'fastify',
    '@fastify/cookie',
    '@fastify/cors',
    '@fastify/helmet',
    '@fastify/jwt',
    '@fastify/rate-limit',
    '@fastify/swagger',
    '@fastify/swagger-ui',
    'ioredis'
  ]
};

export default nextConfig;
