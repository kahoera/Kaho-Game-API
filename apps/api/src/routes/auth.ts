import type { FastifyInstance, FastifyReply } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendError } from '../lib/errors.js';
import { getEnv } from '../env.js';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(40),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128)
});
const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128)
});

type UserForSession = {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN';
  isDisabled: boolean;
};

function setSession(app: FastifyInstance, reply: FastifyReply, user: UserForSession) {
  const env = getEnv();
  const token = app.jwt.sign({ role: user.role }, { sub: user.id, expiresIn: '7d' });
  reply.setCookie(env.COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7
  });
}

function publicUser(user: UserForSession) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid registration data.');
    }

    const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (existing) return sendError(reply, 409, 'EMAIL_IN_USE', 'An account with this email already exists.');

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    try {
      const user = await prisma.user.create({
        data: { name: parsed.data.name, email: parsed.data.email, passwordHash }
      });
      setSession(app, reply, user);
      return reply.code(201).send({ success: true, user: publicUser(user) });
    } catch {
      return sendError(reply, 409, 'EMAIL_IN_USE', 'An account with this email already exists.');
    }
  });

  app.post('/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'VALIDATION_ERROR', 'Enter a valid email and password.');
    }

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      try { await prisma.adminAuditLog.create({ data: { action: 'LOGIN_FAILED', targetType: 'AUTH', detail: 'Invalid credentials' } }); } catch { /* Do not block sign-in on audit failures. */ }
      return sendError(reply, 401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    if (user.isDisabled) {
      try { await prisma.adminAuditLog.create({ data: { action: 'LOGIN_BLOCKED', targetType: 'USER', targetId: user.id, detail: 'Disabled account attempted sign-in' } }); } catch { /* Do not block sign-in on audit failures. */ }
      return sendError(reply, 403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
    }

    setSession(app, reply, user);
    return { success: true, user: publicUser(user) };
  });

  app.post('/auth/logout', async (_request, reply) => {
    reply.clearCookie(getEnv().COOKIE_NAME, { path: '/' });
    return { success: true };
  });

  app.get('/auth/me', { preHandler: app.authenticate }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.authUser!.id },
      select: { id: true, email: true, name: true, role: true }
    });
    return { success: true, user };
  });
}
