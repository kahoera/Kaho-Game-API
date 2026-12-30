import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { createApiKey } from '../lib/security.js';
import { sendError } from '../lib/errors.js';

const createKeySchema = z.object({ name: z.string().trim().min(2).max(40) });

export async function registerAccountRoutes(app: FastifyInstance) {
  app.get('/account/announcements', { preHandler: app.authenticate }, async () => {
    const data = await prisma.announcement.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, title: true, message: true, createdAt: true } });
    return { success: true, data };
  });

  app.get('/account/overview', { preHandler: app.authenticate }, async (request) => {
    const userId = request.authUser!.id;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000); sevenDaysAgo.setHours(0, 0, 0, 0);
    const [activeKeys, requestsToday, requestsWeek, recentRequests] = await Promise.all([
      prisma.apiKey.count({ where: { userId, revokedAt: null } }),
      prisma.apiRequest.count({ where: { userId, createdAt: { gte: today } } }),
      prisma.apiRequest.findMany({ where: { userId, createdAt: { gte: sevenDaysAgo } }, select: { createdAt: true, statusCode: true } }),
      prisma.apiRequest.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 8, select: { method: true, path: true, statusCode: true, durationMs: true, createdAt: true } })
    ]);
    const daily = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(sevenDaysAgo); day.setDate(sevenDaysAgo.getDate() + index);
      const key = day.toISOString().slice(0, 10);
      return { date: key, count: requestsWeek.filter((item) => item.createdAt.toISOString().slice(0, 10) === key).length };
    });
    return { success: true, data: { activeKeys, requestsToday, requestsLast7Days: requestsWeek.length, daily, recentRequests } };
  });

  app.get('/account/keys', { preHandler: app.authenticate }, async (request) => {
    const keys = await prisma.apiKey.findMany({
      where: { userId: request.authUser!.id }, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, prefix: true, dailyLimit: true, lastUsedAt: true, revokedAt: true, createdAt: true }
    });
    return { success: true, data: keys };
  });

  app.post('/account/keys', { preHandler: app.authenticate }, async (request, reply) => {
    const parsed = createKeySchema.safeParse(request.body);
    if (!parsed.success) return sendError(reply, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid API key name.');
    const currentCount = await prisma.apiKey.count({ where: { userId: request.authUser!.id, revokedAt: null } });
    if (currentCount >= 5) return sendError(reply, 409, 'KEY_LIMIT_REACHED', 'You can have up to 5 active API keys.');
    const generated = createApiKey();
    const key = await prisma.apiKey.create({
      data: { userId: request.authUser!.id, name: parsed.data.name, prefix: generated.prefix, keyHash: generated.hash },
      select: { id: true, name: true, prefix: true, dailyLimit: true, createdAt: true }
    });
    return reply.code(201).send({ success: true, data: { key, secret: generated.value } });
  });

  app.delete('/account/keys/:id', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await prisma.apiKey.updateMany({ where: { id, userId: request.authUser!.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!result.count) return sendError(reply, 404, 'KEY_NOT_FOUND', 'API key was not found or is already revoked.');
    return { success: true };
  });
}
