# Kaho Game API

> **One API. Multiple Games.** An open-source, bilingual game-data API platform with a developer dashboard, API keys, usage analytics and an admin panel.

Kaho Game API includes Minecraft Java, public Dota 2, Warframe Market, Roblox public profiles and Fortnite island analytics. Steam, League of Legends, VALORANT public endpoints, FACEIT CS2 profiles, PUBG and Destiny 2 have provider routes that activate when their server-side credentials are configured. VALORANT personal match data still requires Riot production approval and Riot Sign On (RSO) player opt-in.

## Features

- Required email/password accounts with HTTP-only session cookies.
- API key creation, one-time secret display, revocation and daily quotas.
- Minecraft Java server status using the native status protocol (including SRV discovery).
- Mojang player profile and UUID lookup.
- Dota 2 player profiles and recent matches through OpenDota.
- Warframe item catalogue and visible market orders through Warframe Market.
- Roblox public user profiles, username lookup and avatar thumbnails.
- Fortnite island details and public engagement metrics.
- Steam profile summaries and owned games (requires `STEAM_API_KEY`).
- League of Legends account, summoner, ranked entries and recent match IDs (requires `RIOT_API_KEY`).
- VALORANT platform status and content catalogue (requires `RIOT_API_KEY`; personal player data requires Riot RSO approval).
- FACEIT CS2 player profile lookup (requires `FACEIT_API_KEY`).
- PUBG player and match resources (requires `PUBG_API_KEY`).
- Destiny 2 Bungie-name lookup and public profile components (requires `BUNGIE_API_KEY`).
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
| `WEB_ORIGIN` | Recommended | Canonical site origin, e.g. `https://kahogameapi.vercel.app`. The current Vercel deployment URL is also allowed. |
| `ADMIN_EMAIL` | Optional | Initial administrator email. |
| `ADMIN_PASSWORD` | Optional | Initial administrator password (at least 12 characters); set together with `ADMIN_EMAIL`. |
| `STEAM_API_KEY` | Optional | Steam Web API key for profile summaries and owned-game lists. |
| `RIOT_API_KEY` | Optional | Riot Games API key for League of Legends and VALORANT public endpoints. |
| `FACEIT_API_KEY` | Optional | FACEIT Data API key for FACEIT CS2 player profiles. |
| `PUBG_API_KEY` | Optional | PUBG Developer API key for player and match resources. |
| `BUNGIE_API_KEY` | Optional | Bungie API key for Destiny 2 public profile lookups. |
| `COOKIE_NAME` | Optional | Defaults to `kaho_session`. |
| `REDIS_URL` | Optional | Redis TLS URL. If omitted, a small per-instance memory cache is used. |

Use a hosted PostgreSQL database reachable from Vercel. For serverless traffic, configure the provider's pooled connection URL as `DATABASE_URL_POOLED`; keep the direct URL in `DATABASE_URL`. Do not set `NEXT_PUBLIC_API_URL` for the single-project deployment: API calls use same-origin paths. Set it only when deliberately hosting the API on a separate origin.

The committed `apps/web/vercel.json` runs `prisma migrate deploy` automatically on **Production** builds before Next.js is built. Preview builds deliberately skip migrations. The direct `DATABASE_URL` must be configured in Vercel Production and point to the same PostgreSQL database used by the runtime. If `DATABASE_URL_POOLED` is configured, it must point to that same database.

For a manual migration from a local environment, run:

```bash
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
```

If you apply the SQL manually through Supabase SQL Editor or another hosted SQL console, use `apps/api/prisma/migrations/20261224000000_init/migration.sql`, then mark it as applied before future Prisma deploys:

```bash
npx prisma migrate resolve --applied 20261224000000_init --schema apps/api/prisma/schema.prisma
```


```bash
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
```

Use a separate database for Preview deployments rather than pointing unreviewed Preview code at production data. Vercel's `VERCEL_URL` is allowed as an exact origin for each deployment.

## API reference

Base URL: `https://kahogameapi.vercel.app/api/v1` (local standalone API: `http://localhost:4000/api/v1`). All `/api/v1/*` routes require an API key:

```http
Authorization: Bearer kaho_live_YOUR_SECRET
```

| Method | Endpoint | Description |
|---|---|---|
| GET | `/games` | Available game providers |
| GET | `/minecraft/server/:host` | Minecraft Java server status |
| GET | `/minecraft/player/:username` | Mojang player profile |
| GET | `/minecraft/uuid/:username` | Player UUID |
| GET | `/steam/player/:steamId` | Steam profile summary (Steam key and public profile required) |
| GET | `/steam/player/:steamId/games` | Owned Steam games (Steam key; library privacy applies) |
| GET | `/dota2/player/:accountId` | Dota 2 public profile and recent matches (OpenDota) |
| GET | `/warframe/items` | Warframe item catalogue |
| GET | `/warframe/item/:slug/orders` | Warframe Market orders |
| GET | `/roblox/user/:userId` | Roblox public user profile and avatar |
| GET | `/roblox/username/:username` | Roblox username lookup |
| GET | `/fortnite/island/:code` | Fortnite island details |
| GET | `/fortnite/island/:code/metrics` | Fortnite island engagement metrics |
| GET | `/lol/player/:gameName/:tagLine` | LoL account, summoner, rank and recent match IDs (Riot key) |
| GET | `/valorant/status/:region` | VALORANT platform status (Riot key) |
| GET | `/valorant/content` | VALORANT content catalogue (Riot key) |
| GET | `/cs2/player/:nickname` | FACEIT CS2 player profile (FACEIT key) |
| GET | `/pubg/player/:nickname` | PUBG player record and recent match IDs (PUBG key) |
| GET | `/pubg/match/:platform/:matchId` | PUBG match details (PUBG key) |
| GET | `/destiny2/player/:displayName/:displayNameCode` | Destiny 2 public player profile (Bungie key) |

Example:

```bash
curl "https://kahogameapi.vercel.app/api/v1/minecraft/server/mc.hypixel.net" \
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
- [ ] VALORANT personal match history (Riot production approval and RSO player opt-in required)
- [ ] Steam achievements and additional player data
- [ ] CS2 Valve Premier data (separate from FACEIT data)
- [ ] Minecraft Bedrock

## License

MIT — see [LICENSE](LICENSE).
