import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendError } from '../lib/errors.js';

const updateUserSchema = z.object({
  isDisabled: z.boolean().optional(),
  dailyLimit: z.number().int().min(100).max(1_000_000).optional()
}).refine((value) => Object.keys(value).length > 0);

export async function registerAdminRoutes(app: FastifyInstance) {
  app.get('/admin/overview', { preHandler: app.requireAdmin }, async () => {
    const [users, activeKeys, requests, todayRequests, recentRequests, popularPaths] = await Promise.all([
      prisma.user.count(),
      prisma.apiKey.count({ where: { revokedAt: null } }),
      prisma.apiRequest.count(),
      prisma.apiRequest.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.apiRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 10, select: { method: true, path: true, statusCode: true, durationMs: true, createdAt: true } }),
      prisma.apiRequest.groupBy({ by: ['path'], _count: { path: true }, orderBy: { _count: { path: 'desc' } }, take: 5 })
    ]);
    return { success: true, data: { users, activeKeys, requests, todayRequests, recentRequests, popularPaths: popularPaths.map((item) => ({ path: item.path, count: item._count.path })) } };
  });

  app.get('/admin/users', { preHandler: app.requireAdmin }, async () => {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, email: true, name: true, role: true, isDisabled: true, createdAt: true,
        _count: { select: { apiKeys: true, requests: true } } }
    });
    return { success: true, data: users };
  });

  app.patch('/admin/users/:id', { preHandler: app.requireAdmin }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateUserSchema.safeParse(request.body);
    if (!parsed.success) return sendError(reply, 400, 'VALIDATION_ERROR', 'Provide a valid account status or daily limit.');
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return sendError(reply, 404, 'USER_NOT_FOUND', 'User not found.');
    if (parsed.data.isDisabled !== undefined && user.id === request.authUser!.id && parsed.data.isDisabled) {
      return sendError(reply, 400, 'CANNOT_DISABLE_SELF', 'You cannot disable your own admin account.');
    }
    if (parsed.data.isDisabled !== undefined) {
      await prisma.user.update({ where: { id }, data: { isDisabled: parsed.data.isDisabled } });
    }
    if (parsed.data.dailyLimit !== undefined) {
      await prisma.apiKey.updateMany({ where: { userId: id, revokedAt: null }, data: { dailyLimit: parsed.data.dailyLimit } });
    }
    return { success: true };
  });
}
