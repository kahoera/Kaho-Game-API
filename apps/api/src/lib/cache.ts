import { Redis } from 'ioredis';

// Redis is optional. Vercel deployments can omit it and use the per-instance cache.
const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: () => null
    })
  : null;

redis?.on('error', () => {
  // Redis is an optimization; API requests continue using the local fallback cache.
});

const local = new Map<string, { value: string; expiresAt: number }>();
let redisDisabled = false;

async function connectRedis() {
  if (!redis || redisDisabled) return false;
  if (redis.status === 'wait') {
    try {
      await redis.connect();
    } catch {
      redisDisabled = true;
      return false;
    }
  }
  return redis.status === 'ready';
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (await connectRedis()) {
    try {
      const value = await redis!.get(key);
      if (value) return JSON.parse(value) as T;
    } catch {
      redisDisabled = true;
    }
  }
  const item = local.get(key);
  if (!item) return null;
  if (item.expiresAt <= Date.now()) {
    local.delete(key);
    return null;
  }
  try {
    return JSON.parse(item.value) as T;
  } catch {
    local.delete(key);
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const serialized = JSON.stringify(value);
  if (await connectRedis()) {
    try {
      await redis!.set(key, serialized, 'EX', ttlSeconds);
      return;
    } catch {
      redisDisabled = true;
    }
  }
  local.set(key, { value: serialized, expiresAt: Date.now() + ttlSeconds * 1000 });
  if (local.size > 500) {
    const now = Date.now();
    for (const [entryKey, entry] of local) {
      if (entry.expiresAt <= now) local.delete(entryKey);
    }
  }
}

export async function closeCache() {
  if (redis?.status === 'ready') await redis.quit();
}
