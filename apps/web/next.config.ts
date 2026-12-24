import type { NextConfig } from 'next';
import dotenv from 'dotenv';
import { resolve } from 'node:path';

dotenv.config({ path: resolve(process.cwd(), '../../.env') });

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The Vercel project root is apps/web, while API source and Prisma schema live in apps/api.
  outputFileTracingRoot: resolve(process.cwd(), '../..'),
  // Fastify's inject dependency loads set-cookie-parser dynamically. Explicitly
  // include it in the serverless function bundle; otherwise Vercel's tracer can
  // omit the package even though it is installed in the workspace.
  outputFileTracingIncludes: {
    '/[...path]': [
      '../../node_modules/set-cookie-parser/**/*',
      '../../node_modules/light-my-request/**/*'
    ]
  },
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
    'ioredis',
    'light-my-request',
    'set-cookie-parser'
  ],
  webpack(config) {
    // API source follows NodeNext and uses .js specifiers in TypeScript files.
    // Webpack must map those specifiers back to their .ts/.tsx source files.
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      '.js': ['.ts', '.tsx', '.js'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs']
    };
    return config;
  }
};

export default nextConfig;
