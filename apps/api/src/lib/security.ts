import { createHash, randomBytes } from 'node:crypto';

export function hashApiKey(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function createApiKey() {
  const secret = randomBytes(32).toString('hex');
  const value = `kaho_live_${secret}`;
  return { value, prefix: value.slice(0, 18), hash: hashApiKey(value) };
}
