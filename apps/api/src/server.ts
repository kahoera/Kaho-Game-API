import { getApp, initializeApiRuntime } from './app.js';
import { getEnv } from './env.js';
import { prisma } from './lib/prisma.js';
import { closeCache } from './lib/cache.js';

await initializeApiRuntime();
const app = getApp();
const env = getEnv();

await app.listen({ host: env.API_HOST, port: env.API_PORT });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await prisma.$disconnect();
    await closeCache();
    process.exit(0);
  });
}
