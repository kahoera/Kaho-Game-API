import { app, initializeApiRuntime } from './app.js';
import { env } from './env.js';
import { prisma } from './lib/prisma.js';
import { closeCache } from './lib/cache.js';

await initializeApiRuntime();
await app.listen({ host: env.API_HOST, port: env.API_PORT });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await prisma.$disconnect();
    await closeCache();
    process.exit(0);
  });
}
