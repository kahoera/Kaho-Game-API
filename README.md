# Kaho Game API

> **One API. Multiple Games.** An open-source multi-game API platform with account-based access, API keys, usage analytics and an admin dashboard.

**Kaho Game API**, geliştiricilerin farklı oyun verilerine tek bir REST API üzerinden erişebilmesi için tasarlanmış açık kaynak bir platformdur. İlk çalışan sürüm Minecraft Java sunucu durumu ve Mojang oyuncu profili sorgularını sunar. Kullanıcı hesabı zorunludur; API endpoint'leri kişisel API key ile korunur.

[English](#english) · [Türkçe](#türkçe) · [API reference](#api-reference) · [Self-hosting](#self-hosting)

## What's included in v0.1.0

- Email/password registration, login and logout with an HTTP-only session cookie.
- API key creation, listing and revocation. The secret is only shown once; only its SHA-256 hash is stored.
- Minecraft Java Edition server status queried with the native status protocol (no external status API required).
- Mojang Java player profile / UUID lookup.
- Per-key daily request limits, request history and account usage overview.
- Admin bootstrap from environment variables, admin overview and user management endpoints.
- PostgreSQL persistence, optional Redis-backed response cache, Docker Compose and bilingual web UI (English / Türkçe).
- OpenAPI specification at `/reference`.

> **Scope note:** Steam, Counter-Strike 2 and Valorant are planned providers, not implemented in this first release. Do not rely on those endpoints yet. Bedrock status is also planned for a later release; v0.1.0 implements Java Edition status only.

## Requirements

- Node.js 22 LTS (20.11+ supported) and npm 10+
- PostgreSQL 16+
- Redis 7+ (optional at runtime; the API falls back to a small in-memory cache if Redis is unavailable)

## Quick start (local development)

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/kahoera/kaho-game-api.git
   cd kaho-game-api
   npm install
   ```

2. Copy `.env.example` to `.env`. Set a long random `JWT_SECRET` and change the local database password if needed.

3. Start PostgreSQL and Redis:

   ```bash
   docker compose up -d postgres redis
   ```

4. Generate Prisma Client and apply the database migration:

   ```bash
   npm run db:generate
   npm run db:deploy
   ```

5. Start the API and web app:

   ```bash
   npm run dev
   ```

   - Web dashboard: http://localhost:3000
   - API: http://localhost:4000
   - OpenAPI UI: http://localhost:4000/reference
   - Health check: http://localhost:4000/health

The first account matching `ADMIN_EMAIL` is promoted to `ADMIN` on API startup. If it does not exist, it is created using `ADMIN_PASSWORD`. Keep these values private and change the example credentials before exposing the service.

## Self-hosting with Docker Compose

1. Copy `.env.example` to `.env`.
2. Set `JWT_SECRET` to a unique random value, set a strong `POSTGRES_PASSWORD`, and configure `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Set `WEB_ORIGIN` to the public web app origin. Set `NEXT_PUBLIC_API_URL` to the public API origin reachable by browsers.
4. Run:

   ```bash
   docker compose up -d --build
   ```

The API container runs `prisma migrate deploy` before starting. For production, put the web app and API behind HTTPS and use the same-site domain setup (for example, `app.example.com` and `api.example.com`). Never expose PostgreSQL or Redis publicly.

## API authentication

Create an account in the web dashboard, then create an API key under **Dashboard → API Keys**. The key is displayed once. Send it in the `Authorization` header:

```http
Authorization: Bearer kaho_live_YOUR_SECRET
```

Every `/api/v1/*` endpoint requires a valid API key. The default daily limit is 1,000 requests per key. The API rejects requests after the configured limit with HTTP `429`.

## API reference

Base URL: `http://localhost:4000/api/v1`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/games` | List currently available game providers |
| `GET` | `/minecraft/server/:host` | Query a Minecraft Java server |
| `GET` | `/minecraft/player/:username` | Look up a Mojang player profile |
| `GET` | `/minecraft/uuid/:username` | Look up a player's UUID |

### Minecraft server status

```bash
curl "http://localhost:4000/api/v1/minecraft/server/mc.hypixel.net" \
  -H "Authorization: Bearer kaho_live_YOUR_SECRET"
```

Optional query parameters: `port` (1–65535) and `edition=java`. For Java edition, the API tries the Minecraft SRV record when a custom port is not supplied. Hostnames resolving to private, loopback, link-local or otherwise non-public IP ranges are blocked to reduce SSRF risk.

Example response:

```json
{
  "success": true,
  "game": "minecraft",
  "data": {
    "edition": "java",
    "online": true,
    "host": "mc.hypixel.net",
    "port": 25565,
    "version": { "name": "1.8-1.21", "protocol": 47 },
    "players": { "online": 123, "max": 200000 },
    "motd": "A Minecraft Server",
    "latency": 42
  },
  "meta": { "cached": false, "responseTime": 85 }
}
```

The values above are illustrative. Live results depend on the queried server.

### Player profile

```bash
curl "http://localhost:4000/api/v1/minecraft/player/Notch" \
  -H "Authorization: Bearer kaho_live_YOUR_SECRET"
```

### Error format

```json
{
  "success": false,
  "error": {
    "code": "INVALID_API_KEY",
    "message": "A valid API key is required."
  }
}
```

## Admin

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before first startup. The admin dashboard is available at `/admin`. Admin API routes:

- `GET /admin/overview`
- `GET /admin/users`
- `PATCH /admin/users/:id` (update daily limit / disable account)

Admin routes use the browser session and require the `ADMIN` role. Normal public API routes continue to require API keys.

## Project structure

```text
apps/
  api/       Fastify API, Prisma schema and migrations
  web/       Next.js dashboard, login/register and documentation
```

## Security notes

- API keys are generated with cryptographically secure randomness and only SHA-256 hashes are stored.
- Session cookies are HTTP-only and use `SameSite=Lax`; production cookies are `Secure`.
- Mutating browser requests validate the request origin when an `Origin` header is present.
- The Minecraft resolver blocks non-public destination addresses before connecting.
- Set HTTPS, strong secrets, database backups and reverse-proxy request limits in production.
- The starter uses Fastify's in-memory rate limiter. For multi-instance deployments, use a shared rate-limit store before horizontally scaling.

## Roadmap

- [x] Account registration and sessions
- [x] API key lifecycle and daily quotas
- [x] Minecraft Java server status
- [x] Mojang username / UUID lookup
- [x] Dashboard, admin overview and bilingual UI
- [ ] Minecraft Bedrock server status
- [ ] Steam provider
- [ ] Counter-Strike 2 provider
- [ ] Additional game providers and per-provider caching controls

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and do not submit credentials, API keys or real user data.

## License

MIT — see [LICENSE](LICENSE).

---

# Türkçe

Kaho Game API; oyun verilerini tek bir REST API üzerinden sunan, açık kaynaklı ve kendi sunucunda barındırabileceğin bir geliştirici platformudur. İlk sürümde Minecraft Java sunucu durumu ile Mojang oyuncu adı / UUID sorgulaması çalışır. Steam, CS2, Valorant ve Bedrock henüz geliştirme planındadır; bu sürümde kullanılabilir endpoint olarak sunulmaz.

## Hızlı kurulum

1. Depoyu klonla ve paketleri kur:

   ```bash
   git clone https://github.com/kahoera/kaho-game-api.git
   cd kaho-game-api
   npm install
   ```

2. `.env.example` dosyasını `.env` olarak kopyala. `JWT_SECRET` değerini güçlü ve rastgele bir değerle değiştir.
3. PostgreSQL ve Redis'i başlat: `docker compose up -d postgres redis`
4. `npm run db:generate` ve `npm run db:deploy` komutlarını çalıştır.
5. `npm run dev` ile API ve web uygulamasını başlat.

Dashboard: `http://localhost:3000` · API: `http://localhost:4000` · Swagger: `http://localhost:4000/reference`

`ADMIN_EMAIL` ve `ADMIN_PASSWORD` ilk yönetici hesabını oluşturmak / rolünü yükseltmek için kullanılır. Örnek parolaları canlı ortamda kullanma.

## API kullanımı

Dashboard üzerinden hesap oluştur, **API Keys** bölümünden bir anahtar üret ve isteklere `Authorization: Bearer ANAHTAR` başlığını ekle. `/api/v1/*` endpoint'leri anahtarsız çalışmaz. Varsayılan günlük kota anahtar başına 1.000 istektir.

Minecraft sorgusu:

```bash
curl "http://localhost:4000/api/v1/minecraft/server/mc.hypixel.net" \
  -H "Authorization: Bearer kaho_live_YOUR_SECRET"
```

## Önemli

Canlıya almadan önce HTTPS kullan, güçlü secret değerleri belirle, veritabanı yedeği al ve PostgreSQL / Redis portlarını internete açma. Minecraft sunucu sorgusu SSRF riskini azaltmak için özel ve yerel IP aralıklarını engeller. Çoklu API instance dağıtımında paylaşımlı rate-limit deposu eklenmelidir.
