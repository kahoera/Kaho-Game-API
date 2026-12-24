import { getApp, initializeApiRuntime } from '../../../api/src/app';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type SupportedMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS';

const hopByHopHeaders = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length'
]);

async function forwardToFastify(request: Request): Promise<Response> {
  // Secrets, database connection and Fastify plugins are initialized at request
  // time. Next.js can import this module during build without production env vars.
  await initializeApiRuntime();
  const app = getApp();

  const url = new URL(request.url);
  const method = request.method.toUpperCase() as SupportedMethod;
  const headers = Object.fromEntries(request.headers.entries());
  const hasBody = !['GET', 'HEAD'].includes(method);
  const payload = hasBody ? await request.text() : undefined;

  const result = await app.inject({
    method,
    url: `${url.pathname}${url.search}`,
    headers,
    ...(payload === undefined ? {} : { payload })
  });

  const responseHeaders = new Headers();
  for (const [name, value] of Object.entries(result.headers)) {
    if (value === undefined || hopByHopHeaders.has(name.toLowerCase())) continue;
    if (Array.isArray(value)) {
      for (const item of value) responseHeaders.append(name, String(item));
    } else {
      responseHeaders.set(name, String(value));
    }
  }

  const noBody = method === 'HEAD' || result.statusCode === 204 || result.statusCode === 304;
  return new Response(noBody ? null : result.body, {
    status: result.statusCode,
    headers: responseHeaders
  });
}

export const GET = forwardToFastify;
export const HEAD = forwardToFastify;
export const POST = forwardToFastify;
export const PUT = forwardToFastify;
export const PATCH = forwardToFastify;
export const DELETE = forwardToFastify;
export const OPTIONS = forwardToFastify;
