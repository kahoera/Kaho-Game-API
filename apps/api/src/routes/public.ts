import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { cacheGet, cacheSet } from '../lib/cache.js';
import { sendError } from '../lib/errors.js';
import { queryJavaServer, MinecraftQueryError } from '../services/minecraft.js';

const serverQuery = z.object({
  port: z.coerce.number().int().min(1).max(65535).optional(),
  edition: z.enum(['java']).default('java')
});

export async function registerPublicRoutes(app: FastifyInstance) {
  app.get('/api/v1/games', { schema: { tags: ['Games'], summary: 'List available game providers', security: [{ bearerAuth: [] }] }, preHandler: app.authenticateApiKey }, async () => ({
    success: true,
    data: [{ id: 'minecraft', name: 'Minecraft', editions: ['Java'], features: ['server-status', 'player-profile', 'uuid-lookup'], status: 'available' }]
  }));

  app.get('/api/v1/minecraft/server/:host', { schema: { tags: ['Minecraft'], summary: 'Query a Minecraft Java server', security: [{ bearerAuth: [] }] }, preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { host } = request.params as { host: string };
    const parsed = serverQuery.safeParse(request.query);
    if (!parsed.success) return sendError(reply, 400, 'VALIDATION_ERROR', 'Invalid port or edition.');
    const cacheKey = `minecraft:java:${host.toLowerCase()}:${parsed.data.port ?? 'srv'}`;
    const cached = await cacheGet<Awaited<ReturnType<typeof queryJavaServer>>>(cacheKey);
    if (cached) return { success: true, game: 'minecraft', data: cached, meta: { cached: true, responseTime: 0 } };
    const startedAt = Date.now();
    try {
      const data = await queryJavaServer(host, parsed.data.port);
      await cacheSet(cacheKey, data, 30);
      return { success: true, game: 'minecraft', data, meta: { cached: false, responseTime: Date.now() - startedAt } };
    } catch (error) {
      if (error instanceof MinecraftQueryError) return sendError(reply, error.statusCode, error.code, error.message);
      request.log.error({ err: error }, 'Minecraft server query failed');
      return sendError(reply, 502, 'MINECRAFT_QUERY_FAILED', 'The Minecraft server could not be queried.');
    }
  });

  app.get('/api/v1/minecraft/player/:username', { schema: { tags: ['Minecraft'], summary: 'Look up a Mojang player profile', security: [{ bearerAuth: [] }] }, preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { username } = request.params as { username: string };
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return sendError(reply, 400, 'INVALID_USERNAME', 'Minecraft usernames must contain 3–16 letters, numbers or underscores.');
    const cacheKey = `minecraft:player:${username.toLowerCase()}`;
    const cached = await cacheGet<{ id: string; name: string }>(cacheKey);
    if (cached) return { success: true, game: 'minecraft', data: cached, meta: { cached: true } };
    try {
      const response = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`, { signal: AbortSignal.timeout(5000) });
      if (response.status === 404 || response.status === 204) return sendError(reply, 404, 'PLAYER_NOT_FOUND', 'Minecraft player was not found.');
      if (!response.ok) return sendError(reply, 502, 'MOJANG_UNAVAILABLE', 'Mojang profile service is temporarily unavailable.');
      const profile = await response.json() as { id?: string; name?: string };
      if (!profile.id || !profile.name) return sendError(reply, 502, 'INVALID_UPSTREAM_RESPONSE', 'Mojang returned an invalid profile.');
      const data = { id: profile.id, name: profile.name };
      await cacheSet(cacheKey, data, 300);
      return { success: true, game: 'minecraft', data, meta: { cached: false } };
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') return sendError(reply, 504, 'UPSTREAM_TIMEOUT', 'Mojang profile request timed out.');
      request.log.error({ err: error }, 'Mojang profile lookup failed');
      return sendError(reply, 502, 'MOJANG_UNAVAILABLE', 'Mojang profile service is temporarily unavailable.');
    }
  });

  app.get('/api/v1/minecraft/uuid/:username', { schema: { tags: ['Minecraft'], summary: 'Look up a Minecraft player UUID', security: [{ bearerAuth: [] }] }, preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { username } = request.params as { username: string };
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return sendError(reply, 400, 'INVALID_USERNAME', 'Minecraft usernames must contain 3–16 letters, numbers or underscores.');
    const cacheKey = `minecraft:player:${username.toLowerCase()}`;
    let profile = await cacheGet<{ id: string; name: string }>(cacheKey);
    const wasCached = Boolean(profile);
    if (!profile) {
      try {
        const response = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`, { signal: AbortSignal.timeout(5000) });
        if (response.status === 404 || response.status === 204) return sendError(reply, 404, 'PLAYER_NOT_FOUND', 'Minecraft player was not found.');
        if (!response.ok) return sendError(reply, 502, 'MOJANG_UNAVAILABLE', 'Mojang profile service is temporarily unavailable.');
        const body = await response.json() as { id?: string; name?: string };
        if (!body.id || !body.name) return sendError(reply, 502, 'INVALID_UPSTREAM_RESPONSE', 'Mojang returned an invalid profile.');
        profile = { id: body.id, name: body.name };
        await cacheSet(cacheKey, profile, 300);
      } catch {
        return sendError(reply, 502, 'MOJANG_UNAVAILABLE', 'Mojang profile service is temporarily unavailable.');
      }
    }
    return { success: true, game: 'minecraft', data: { uuid: profile.id, username: profile.name }, meta: { cached: wasCached } };
  });
}
