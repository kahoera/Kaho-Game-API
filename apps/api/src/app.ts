import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import bcrypt from 'bcryptjs';
import { getEnv } from './env.js';
import { prisma } from './lib/prisma.js';
import { hashApiKey } from './lib/security.js';
import { sendError } from './lib/errors.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerAccountRoutes } from './routes/account.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerPublicRoutes } from './routes/public.js';
import { registerGameProviderRoutes } from './routes/game-providers.js';
import type { AuthenticatedApiKey, SessionUser } from './lib/types.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: SessionUser | null;
    apiKey: AuthenticatedApiKey | null;
    requestStartedAt: number;
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateApiKey: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

let appInstance: FastifyInstance | null = null;
let runtimeReady: Promise<void> | null = null;
let maintenanceCache = { enabled: false, expiresAt: 0 };

async function bootstrapAdmin(app: FastifyInstance) {
  const env = getEnv();
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;

  const email = env.ADMIN_EMAIL.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'ADMIN') {
      await prisma.user.update({ where: { id: existing.id }, data: { role: 'ADMIN' } });
    }
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await prisma.user.create({
    data: { email, name: 'Kaho Admin', passwordHash, role: 'ADMIN' }
  });
  app.log.info(`Admin account created for ${email}`);
}

async function createApiApp(): Promise<FastifyInstance> {
  const env = getEnv();
  const app = Fastify({
    logger: true,
    trustProxy: env.NODE_ENV === 'production'
  });

  const allowedOrigins = new Set([
    env.WEB_ORIGIN,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : ''
  ].filter(Boolean));

  app.decorateRequest('authUser', null);
  app.decorateRequest('apiKey', null);
  app.decorateRequest('requestStartedAt', 0);

  await app.register(cookie);
  await app.register(cors, {
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
    credentials: true
  });
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(jwt, { secret: env.JWT_SECRET });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Kaho Game API',
        description: 'Multi-game API platform. API key required for /api/v1 routes.',
        version: '0.1.0'
      },
      servers: [{ url: '/' }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer' }
        }
      }
    }
  });
  await app.register(swaggerUI, { routePrefix: '/reference' });

  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies[env.COOKIE_NAME];
    if (!token) {
      sendError(reply, 401, 'AUTH_REQUIRED', 'Please sign in to continue.');
      return;
    }

    try {
      const payload = app.jwt.verify<{ sub: string; role: 'USER' | 'ADMIN' }>(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, role: true, isDisabled: true }
      });
      if (!user || user.isDisabled) {
        sendError(reply, 401, 'SESSION_INVALID', 'Your session is invalid or your account is disabled.');
        return;
      }
      request.authUser = { id: user.id, role: user.role };
    } catch {
      sendError(reply, 401, 'SESSION_INVALID', 'Your session has expired. Please sign in again.');
    }
  });

  app.decorate('requireAdmin', async (request: FastifyRequest, reply: FastifyReply) => {
    await app.authenticate(request, reply);
    if (reply.sent) return;
    if (request.authUser?.role !== 'ADMIN') {
      sendError(reply, 403, 'ADMIN_REQUIRED', 'Administrator access is required.');
    }
  });

  app.decorate('authenticateApiKey', async (request: FastifyRequest, reply: FastifyReply) => {
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token.startsWith('kaho_live_')) {
      sendError(reply, 401, 'INVALID_API_KEY', 'A valid API key is required.');
      return;
    }

    const key = await prisma.apiKey.findUnique({
      where: { keyHash: hashApiKey(token) },
      include: { user: { select: { id: true, isDisabled: true } } }
    });
    if (!key || key.revokedAt || key.user.isDisabled) {
      sendError(reply, 401, 'INVALID_API_KEY', 'A valid API key is required.');
      return;
    }

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const used = await prisma.apiRequest.count({
      where: { apiKeyId: key.id, createdAt: { gte: dayStart } }
    });
    if (used >= key.dailyLimit) {
      sendError(reply, 429, 'DAILY_LIMIT_REACHED', 'This API key has reached its daily request limit.');
      return;
    }
    request.apiKey = { id: key.id, userId: key.userId, dailyLimit: key.dailyLimit };
  });

  app.addHook('onRequest', async (request) => {
    request.requestStartedAt = Date.now();
  });

  app.addHook('preHandler', async (request, reply) => {
    const method = request.method.toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const origin = request.headers.origin;
      if (origin && !allowedOrigins.has(origin)) {
        return sendError(reply, 403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.');
      }
    }
    if (request.url.startsWith('/api/v1/')) {
      if (Date.now() > maintenanceCache.expiresAt) {
        try {
          const setting = await prisma.platformSetting.findUnique({ where: { key: 'maintenanceMode' } });
          maintenanceCache = { enabled: setting?.value === 'true', expiresAt: Date.now() + 15_000 };
        } catch (error) {
          request.log.warn({ err: error }, 'Could not refresh maintenance mode cache');
          maintenanceCache.expiresAt = Date.now() + 5_000;
        }
      }
      if (maintenanceCache.enabled) return sendError(reply, 503, 'MAINTENANCE_MODE', 'The API is temporarily unavailable for scheduled maintenance.');
    }
  });

  app.addHook('onSend', async (request, reply, payload) => {
    const apiKey = request.apiKey;
    if (!request.url.startsWith('/api/v1/') || !apiKey) return payload;

    const entry = {
      method: request.method,
      path: request.url.split('?')[0]!.slice(0, 255),
      statusCode: reply.statusCode,
      durationMs: Math.max(0, Date.now() - request.requestStartedAt),
      userId: apiKey.userId,
      apiKeyId: apiKey.id
    };

    try {
      await Promise.all([
        prisma.apiRequest.create({ data: entry }),
        prisma.apiKey.update({
          where: { id: apiKey.id },
          data: { lastUsedAt: new Date() }
        })
      ]);
    } catch (error) {
      request.log.error({ err: error }, 'Could not store API request usage');
    }
    return payload;
  });

  app.get('/health', async () => ({
    success: true,
    status: 'ok',
    service: 'kaho-game-api'
  }));

  await registerAuthRoutes(app);
  await registerAccountRoutes(app);
  await registerAdminRoutes(app);
  await registerPublicRoutes(app);
  await registerGameProviderRoutes(app);

  app.setNotFoundHandler((_request, reply) => {
    sendError(reply, 404, 'NOT_FOUND', 'The requested route does not exist.');
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, 'Unhandled request error');
    if (reply.sent) return;

    const statusCode =
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof error.statusCode === 'number'
        ? error.statusCode
        : 500;

    return sendError(
      reply,
      statusCode < 500 ? statusCode : 500,
      'INTERNAL_ERROR',
      'An unexpected server error occurred.'
    );
  });

  await app.ready();
  return app;
}

/** Initialize resources only when the API is actually invoked, not during Next.js build. */
export function initializeApiRuntime(): Promise<void> {
  if (!runtimeReady) {
    runtimeReady = (async () => {
      const app = await createApiApp();
      await prisma.$connect();
      await bootstrapAdmin(app);
      appInstance = app;
    })().catch((error) => {
      runtimeReady = null;
      appInstance = null;
      throw error;
    });
  }
  return runtimeReady;
}

export function getApp(): FastifyInstance {
  if (!appInstance) {
    throw new Error('Kaho Game API has not been initialized. Call initializeApiRuntime() first.');
  }
  return appInstance;
}
