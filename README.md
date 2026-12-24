# Kaho Game API

> **One API. Multiple Games.** An open-source, bilingual game-data API platform with a developer dashboard, API keys, usage analytics and an admin panel.

Kaho Game API currently provides Minecraft Java server status and Mojang player profile lookups. Steam, CS2, Valorant and Bedrock are planned providers, not available endpoints in v0.1.0.

## Features

- Required email/password accounts with HTTP-only session cookies.
- API key creation, one-time secret display, revocation and daily quotas.
- Minecraft Java server status using the native status protocol (including SRV discovery).
- Mojang player profile and UUID lookup.
- PostgreSQL persistence, request history and usage analytics.
- Admin bootstrap through environment variables and admin user management.
- English / Turkish dashboard and OpenAPI UI at `/reference`.
- Vercel serverless deployment or Docker Compose self-hosting.

## Deploy to Vercel

The dashboard and API run in **one Next.js Vercel project**. A catch-all Next.js Node.js route forwards incoming paths to the Fastify app, so browser sessions and public API requests share one origin. No standalone API server is needed on Vercel.

1. Import [kahoera/Kaho-Game-API](https://github.com/kahoera/Kaho-Game-API) into Vercel.
2. Set **Root Directory** to `apps/web`.
3. Keep **Include source files outside of the Root Directory in the Build Step** enabled (the API and Prisma schema are in `apps/api`).
4. The committed `apps/web/vercel.json` config runs the install from the monorepo root with `npm install --include=dev`, so TypeScript build dependencies are included.
5. It also runs `npm run build --workspace @kaho-game/web` from the monorepo root.
6. Keep the Output Directory on the Next.js default.

If you manually override commands in the Vercel dashboard, use these exact values:
- Install Command: `cd ../.. && npm install --include=dev`
- Build Command: `cd ../.. && npm run build --workspace @kaho-game/web`

### Environment variables

| Name | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Direct PostgreSQL connection string, used by Prisma migrations. |
| `DATABASE_URL_POOLED` | Recommended | Pooled PostgreSQL URL used by serverless Prisma Client. |
| `JWT_SECRET` | Yes | Random secret with at least 32 characters. |
| `WEB_ORIGIN` | Recommended | Canonical site origin, e.g. `https://your-project.vercel.app`. The current Vercel deployment URL is also allowed. |
| `ADMIN_EMAIL` | Optional | Initial administrator email. |
| `ADMIN_PASSWORD` | Optional | Initial administrator password (at least 12 characters); set together with `ADMIN_EMAIL`. |
| `COOKIE_NAME` | Optional | Defaults to `kaho_session`. |
| `REDIS_URL` | Optional | Redis TLS URL. If omitted, a small per-instance memory cache is used. |

Use a hosted PostgreSQL database reachable from Vercel. For serverless traffic, configure the provider's pooled connection URL as `DATABASE_URL_POOLED`; keep the direct URL in `DATABASE_URL`. Do not set `NEXT_PUBLIC_API_URL` for the single-project deployment: API calls use same-origin paths. Set it only when deliberately hosting the API on a separate origin.

**Important:** Vercel does not automatically apply Prisma migrations. Before allowing users to register or log in, apply the committed initial migration to the same PostgreSQL database used by `DATABASE_URL`:

```bash
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
```

For a Supabase SQL Editor or another hosted SQL console, run the SQL in `apps/api/prisma/migrations/20261224000000_init/migration.sql` against the target database. If you apply it manually rather than with Prisma CLI, mark that migration as applied before running future `prisma migrate deploy` commands:

```bash
npx prisma migrate resolve --applied 20261224000000_init --schema apps/api/prisma/schema.prisma
```

Apply migrations to the same database project/schema that the Vercel runtime connection points to. If using `DATABASE_URL_POOLED`, it must point to the same database as `DATABASE_URL`.


```bash
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
```

Use a separate database for Preview deployments rather than pointing unreviewed Preview code at production data. Vercel's `VERCEL_URL` is allowed as an exact origin for each deployment.

## API reference

Base URL: `https://YOUR-VERCEL-DOMAIN.vercel.app/api/v1` (local standalone API: `http://localhost:4000/api/v1`). All `/api/v1/*` routes require an API key:

```http
Authorization: Bearer kaho_live_YOUR_SECRET
```

| Method | Endpoint | Description |
|---|---|---|
| GET | `/games` | Available game providers |
| GET | `/minecraft/server/:host` | Minecraft Java server status |
| GET | `/minecraft/player/:username` | Mojang player profile |
| GET | `/minecraft/uuid/:username` | Player UUID |

Example:

```bash
curl "https://YOUR-VERCEL-DOMAIN.vercel.app/api/v1/minecraft/server/mc.hypixel.net" \
  -H "Authorization: Bearer kaho_live_YOUR_SECRET"
```

For server status, optional query parameters are `port` (1–65535) and `edition=java`. If no port is supplied, the API tries the Minecraft SRV record and then port 25565. Non-public, local and reserved IP addresses are blocked.

## Local development

Requirements: Node.js 22+, npm 10+, PostgreSQL 16+. Redis is optional.

```bash
git clone https://github.com/kahoera/Kaho-Game-API.git
cd Kaho-Game-API
npm install
cp .env.example .env
docker compose up -d postgres redis
npm run db:generate
npm run db:deploy
npm run dev
```

Dashboard: `http://localhost:3000` · API: `http://localhost:4000` · Swagger: `http://localhost:3000/reference`.

The local `.env` must contain a strong `JWT_SECRET` and a working `DATABASE_URL`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to create/promote the initial admin account.

## Docker self-hosting

Copy `.env.example` to `.env`, set strong secrets and `POSTGRES_PASSWORD`, then run `docker compose up -d --build`. The API container applies Prisma migrations on startup. Never expose PostgreSQL or Redis directly to the public internet.

## Security

- API secrets are generated cryptographically and stored only as SHA-256 hashes.
- Session cookies are HTTP-only; production cookies are Secure and SameSite=Lax.
- Mutating browser requests validate their origin.
- Minecraft DNS results are checked against non-public IP ranges before connecting.
- In-memory cache and Fastify's default rate limiter are per-instance. Add shared infrastructure before relying on cross-instance cache or rate-limit consistency.

## Roadmap

- [x] Accounts, sessions and API key lifecycle
- [x] Daily quota and usage analytics
- [x] Minecraft Java status and Mojang profile lookup
- [x] Bilingual dashboard, admin panel and OpenAPI docs
- [ ] Minecraft Bedrock
- [ ] Steam and Counter-Strike 2
- [ ] Additional game providers

## License

MIT — see [LICENSE](LICENSE).
