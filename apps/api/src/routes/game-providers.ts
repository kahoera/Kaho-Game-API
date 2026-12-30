import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { cacheGet, cacheSet } from '../lib/cache.js';
import { sendError } from '../lib/errors.js';

class ProviderError extends Error {
  constructor(public statusCode: number, public code: string, message: string) {
    super(message);
    this.name = 'ProviderError';
  }
}

async function providerJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(8_000)
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new ProviderError(504, 'PROVIDER_TIMEOUT', 'The upstream game service timed out.');
    }
    throw new ProviderError(502, 'PROVIDER_UNAVAILABLE', 'The upstream game service could not be reached.');
  }

  const payload = await response.json().catch(() => null) as T | null;
  if (!response.ok) {
    if (response.status === 404) throw new ProviderError(404, 'PROVIDER_NOT_FOUND', 'The requested game profile or resource was not found.');
    if (response.status === 429) throw new ProviderError(429, 'PROVIDER_RATE_LIMITED', 'The upstream game service rate limit was reached.');
    if (response.status === 401 || response.status === 403) {
      throw new ProviderError(503, 'PROVIDER_AUTH_FAILED', 'The upstream provider rejected its server credentials or permissions.');
    }
    throw new ProviderError(502, 'PROVIDER_REQUEST_FAILED', 'The upstream game service returned an error.');
  }
  if (payload === null) throw new ProviderError(502, 'PROVIDER_INVALID_RESPONSE', 'The upstream game service returned invalid JSON.');
  return payload;
}

async function cachedProvider<T>(key: string, ttlSeconds: number, loader: () => Promise<T>) {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return { data: cached, cached: true };
  const data = await loader();
  await cacheSet(key, data, ttlSeconds);
  return { data, cached: false };
}

function providerFailure(request: FastifyRequest, reply: FastifyReply, error: unknown, provider: string) {
  if (error instanceof ProviderError) {
    request.log.warn({ provider, code: error.code, statusCode: error.statusCode }, 'Game provider request failed');
    return sendError(reply, error.statusCode, error.code, error.message);
  }
  request.log.warn({ provider, err: error }, 'Unexpected game provider failure');
  return sendError(reply, 502, 'PROVIDER_REQUEST_FAILED', 'The game data provider is temporarily unavailable.');
}

function requireProviderKey(reply: FastifyReply, envName: string, provider: string) {
  if (process.env[envName]) return null;
  return sendError(reply, 503, 'PROVIDER_NOT_CONFIGURED', provider + ' integration is not configured on this deployment.');
}

export function getGameCatalogue() {
  const keyStatus = (name: string) => process.env[name] ? 'available' : 'needs_configuration';
  return [
    { id: 'minecraft', name: 'Minecraft', status: 'available', features: ['java-server-status', 'player-profile', 'uuid-lookup'] },
    { id: 'dota2', name: 'Dota 2', status: 'available', features: ['player-profile', 'recent-matches'], source: 'OpenDota' },
    { id: 'warframe', name: 'Warframe', status: 'available', features: ['item-catalogue', 'market-orders', 'top-orders'], source: 'Warframe Market' },
    { id: 'roblox', name: 'Roblox', status: 'available', features: ['public-user-profile', 'avatar-thumbnail'], source: 'Roblox public APIs' },
    { id: 'fortnite', name: 'Fortnite', status: 'available', features: ['island-details', 'island-engagement-metrics'], source: 'Epic Fortnite Data API' },
    { id: 'steam', name: 'Steam', status: keyStatus('STEAM_API_KEY'), features: ['player-profile', 'owned-games'], requires: ['STEAM_API_KEY'] },
    { id: 'league-of-legends', name: 'League of Legends', status: keyStatus('RIOT_API_KEY'), features: ['riot-account', 'summoner-profile', 'ranked-entries', 'recent-match-ids'], requires: ['RIOT_API_KEY'] },
    { id: 'valorant', name: 'VALORANT', status: keyStatus('RIOT_API_KEY'), features: ['platform-status', 'content-catalogue'], playerData: 'Requires Riot-approved production access and Riot Sign On (RSO) player opt-in.', requires: ['RIOT_API_KEY', 'Riot RSO approval for player data'] },
    { id: 'cs2', name: 'Counter-Strike 2', status: keyStatus('FACEIT_API_KEY'), features: ['FACEIT-player-profile'], requires: ['FACEIT_API_KEY'] },
    { id: 'pubg', name: 'PUBG: Battlegrounds', status: keyStatus('PUBG_API_KEY'), features: ['player-profile', 'recent-match-ids', 'match-details'], requires: ['PUBG_API_KEY'] },
    { id: 'destiny2', name: 'Destiny 2', status: keyStatus('BUNGIE_API_KEY'), features: ['Bungie-name-search', 'public-player-profile'], requires: ['BUNGIE_API_KEY'] }
  ];
}

export async function registerGameProviderRoutes(app: FastifyInstance) {
  // Steam Web API: profile summaries and owned games. Steam privacy settings still apply.
  app.get('/api/v1/steam/player/:steamId', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'STEAM_API_KEY', 'Steam');
    if (missing) return missing;
    const { steamId } = request.params as { steamId: string };
    if (!/^\d{17}$/.test(steamId)) return sendError(reply, 400, 'INVALID_STEAM_ID', 'A 17-digit SteamID64 is required.');
    try {
      const params = new URLSearchParams({ key: process.env.STEAM_API_KEY!, steamids: steamId });
      const result = await cachedProvider('steam:player:' + steamId, 60, () =>
        providerJson<{ response: { players: unknown[] } }>('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?' + params));
      return { success: true, game: 'steam', data: result.data.response.players[0] ?? null, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'steam'); }
  });

  app.get('/api/v1/steam/player/:steamId/games', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'STEAM_API_KEY', 'Steam');
    if (missing) return missing;
    const { steamId } = request.params as { steamId: string };
    if (!/^\d{17}$/.test(steamId)) return sendError(reply, 400, 'INVALID_STEAM_ID', 'A 17-digit SteamID64 is required.');
    const query = z.object({ includeFreeGames: z.enum(['true', 'false']).default('true') }).safeParse(request.query);
    if (!query.success) return sendError(reply, 400, 'VALIDATION_ERROR', 'Invalid Steam query parameters.');
    try {
      const params = new URLSearchParams({
        key: process.env.STEAM_API_KEY!,
        steamid: steamId,
        include_appinfo: 'true',
        include_played_free_games: query.data.includeFreeGames
      });
      const result = await cachedProvider('steam:games:' + steamId + ':' + query.data.includeFreeGames, 120, () =>
        providerJson<{ response: { game_count: number; games: unknown[] } }>('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?' + params));
      return { success: true, game: 'steam', data: result.data.response, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'steam'); }
  });

  // Dota 2: public OpenDota profile and recent-match data.
  app.get('/api/v1/dota2/player/:accountId', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { accountId } = request.params as { accountId: string };
    if (!/^\d{1,10}$/.test(accountId) || Number(accountId) > 4_294_967_295) {
      return sendError(reply, 400, 'INVALID_DOTA_ACCOUNT_ID', 'A valid 32-bit Dota 2 account ID is required.');
    }
    try {
      const result = await cachedProvider('dota2:player:' + accountId, 90, async () => {
        const [profile, recentMatches] = await Promise.all([
          providerJson<Record<string, unknown>>('https://api.opendota.com/api/players/' + accountId),
          providerJson<unknown[]>('https://api.opendota.com/api/players/' + accountId + '/recentMatches')
        ]);
        return { profile, recentMatches };
      });
      return { success: true, game: 'dota2', data: result.data, meta: { cached: result.cached, source: 'OpenDota' } };
    } catch (error) { return providerFailure(request, reply, error, 'dota2'); }
  });

  // Warframe.market v2: public item catalogue and visible market orders.
  app.get('/api/v1/warframe/items', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const locale = z.string().regex(/^(en|tr|de|fr|es|it|pl|ru|uk|ko|ja|zh-hans|zh-hant|pt)$/).default('en').safeParse((request.query as { language?: string }).language);
    if (!locale.success) return sendError(reply, 400, 'INVALID_LANGUAGE', 'Unsupported Warframe Market language.');
    try {
      const result = await cachedProvider('warframe:items:' + locale.data, 21_600, () =>
        providerJson<{ data: unknown[] }>('https://api.warframe.market/v2/items', { headers: { Language: locale.data, Platform: 'pc' } }));
      return { success: true, game: 'warframe', data: result.data.data, meta: { cached: result.cached, source: 'Warframe Market' } };
    } catch (error) { return providerFailure(request, reply, error, 'warframe'); }
  });

  app.get('/api/v1/warframe/item/:slug/orders', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { slug } = request.params as { slug: string };
    if (!/^[a-z0-9-]{2,100}$/.test(slug)) return sendError(reply, 400, 'INVALID_ITEM_SLUG', 'A valid Warframe Market item slug is required.');
    const query = z.object({
      platform: z.enum(['pc', 'ps4', 'xbox', 'switch', 'mobile']).default('pc'),
      top: z.enum(['true', 'false']).default('true'),
      crossplay: z.enum(['true', 'false']).default('false')
    }).safeParse(request.query);
    if (!query.success) return sendError(reply, 400, 'VALIDATION_ERROR', 'Invalid Warframe Market query parameters.');
    try {
      const suffix = query.data.top ? '/top' : '';
      const result = await cachedProvider('warframe:orders:' + slug + ':' + query.data.platform + ':' + query.data.crossplay + ':' + query.data.top, 20, () =>
        providerJson<unknown>('https://api.warframe.market/v2/orders/item/' + encodeURIComponent(slug) + suffix, {
          headers: { Language: 'en', Platform: query.data.platform, Crossplay: query.data.crossplay }
        }));
      return { success: true, game: 'warframe', data: result.data, meta: { cached: result.cached, source: 'Warframe Market' } };
    } catch (error) { return providerFailure(request, reply, error, 'warframe'); }
  });

  // Roblox public profiles and avatar thumbnails only; no private inventory/Open Cloud access.
  app.get('/api/v1/roblox/user/:userId', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { userId } = request.params as { userId: string };
    if (!/^\d{1,20}$/.test(userId)) return sendError(reply, 400, 'INVALID_ROBLOX_USER_ID', 'A numeric Roblox user ID is required.');
    try {
      const result = await cachedProvider('roblox:user:' + userId, 300, async () => {
        const [profile, avatar] = await Promise.all([
          providerJson<Record<string, unknown>>('https://users.roblox.com/v1/users/' + userId),
          providerJson<{ data: unknown[] }>('https://thumbnails.roblox.com/v1/users/avatar-headshot?' + new URLSearchParams({ userIds: userId, size: '150x150', format: 'Png', isCircular: 'false' }))
        ]);
        return { profile, avatar: avatar.data[0] ?? null };
      });
      return { success: true, game: 'roblox', data: result.data, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'roblox'); }
  });

  app.get('/api/v1/roblox/username/:username', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { username } = request.params as { username: string };
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return sendError(reply, 400, 'INVALID_ROBLOX_USERNAME', 'A valid Roblox username is required.');
    try {
      const result = await cachedProvider('roblox:username:' + username.toLowerCase(), 300, () =>
        providerJson<{ data: unknown[] }>('https://users.roblox.com/v1/usernames/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
        }));
      return { success: true, game: 'roblox', data: result.data.data[0] ?? null, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'roblox'); }
  });

  // Fortnite's public Ecosystem Data API reports island analytics, not individual player profiles.
  app.get('/api/v1/fortnite/island/:code', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { code } = request.params as { code: string };
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(code)) return sendError(reply, 400, 'INVALID_FORTNITE_ISLAND_CODE', 'A valid Fortnite island code is required.');
    try {
      const result = await cachedProvider('fortnite:island:' + code, 300, () =>
        providerJson<unknown>('https://api.fortnite.com/ecosystem/v1/islands/' + encodeURIComponent(code)));
      return { success: true, game: 'fortnite', data: result.data, meta: { cached: result.cached, source: 'Epic Fortnite Data API' } };
    } catch (error) { return providerFailure(request, reply, error, 'fortnite'); }
  });

  app.get('/api/v1/fortnite/island/:code/metrics', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const { code } = request.params as { code: string };
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(code)) return sendError(reply, 400, 'INVALID_FORTNITE_ISLAND_CODE', 'A valid Fortnite island code is required.');
    try {
      const result = await cachedProvider('fortnite:metrics:' + code, 300, () =>
        providerJson<unknown>('https://api.fortnite.com/ecosystem/v1/islands/' + encodeURIComponent(code) + '/metrics'));
      return { success: true, game: 'fortnite', data: result.data, meta: { cached: result.cached, historyDays: 7 } };
    } catch (error) { return providerFailure(request, reply, error, 'fortnite'); }
  });

  // League of Legends: Riot ID -> PUUID -> summoner, ranked entries and recent match IDs.
  app.get('/api/v1/lol/player/:gameName/:tagLine', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'RIOT_API_KEY', 'Riot Games');
    if (missing) return missing;
    const { gameName, tagLine } = request.params as { gameName: string; tagLine: string };
    const query = z.object({
      region: z.enum(['americas', 'asia', 'europe', 'sea']).default('europe'),
      platform: z.enum(['euw1', 'eun1', 'tr1', 'na1', 'br1', 'la1', 'la2', 'kr', 'jp1', 'oc1', 'ph2', 'sg2', 'th2', 'tw2', 'vn2']).default('euw1')
    }).safeParse(request.query);
    if (!query.success || !/^[\w .'-]{1,32}$/.test(gameName) || !/^[A-Za-z0-9]{2,8}$/.test(tagLine)) {
      return sendError(reply, 400, 'VALIDATION_ERROR', 'Provide a valid Riot ID, region and platform.');
    }
    const headers = { 'X-Riot-Token': process.env.RIOT_API_KEY! };
    try {
      const result = await cachedProvider('lol:player:' + gameName.toLowerCase() + ':' + tagLine.toLowerCase() + ':' + query.data.region + ':' + query.data.platform, 90, async () => {
        const account = await providerJson<{ puuid: string; gameName: string; tagLine: string }>(
          'https://' + query.data.region + '.api.riotgames.com/riot/account/v1/accounts/by-riot-id/' + encodeURIComponent(gameName) + '/' + encodeURIComponent(tagLine),
          { headers }
        );
        const summoner = await providerJson<{ id: string; puuid: string; profileIconId: number; summonerLevel: number }>(
          'https://' + query.data.platform + '.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/' + encodeURIComponent(account.puuid),
          { headers }
        );
        const [ranks, matchIds] = await Promise.all([
          providerJson<unknown[]>('https://' + query.data.platform + '.api.riotgames.com/lol/league/v4/entries/by-summoner/' + encodeURIComponent(summoner.id), { headers }),
          providerJson<string[]>('https://' + query.data.region + '.api.riotgames.com/lol/match/v5/matches/by-puuid/' + encodeURIComponent(account.puuid) + '/ids?start=0&count=10', { headers })
        ]);
        return { account, summoner, rankedEntries: ranks, recentMatchIds: matchIds };
      });
      return { success: true, game: 'league-of-legends', data: result.data, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'league-of-legends'); }
  });

  // VALORANT public status/content only. Personal match data requires approved production access and Riot Sign On opt-in.
  app.get('/api/v1/valorant/status/:region', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'RIOT_API_KEY', 'Riot Games');
    if (missing) return missing;
    const { region } = request.params as { region: string };
    if (!['na', 'eu', 'ap', 'kr'].includes(region)) return sendError(reply, 400, 'INVALID_VALORANT_REGION', 'Region must be na, eu, ap or kr.');
    try {
      const result = await cachedProvider('valorant:status:' + region, 120, () =>
        providerJson<unknown>('https://' + region + '.api.riotgames.com/val/status/v1/platform-data', { headers: { 'X-Riot-Token': process.env.RIOT_API_KEY! } }));
      return { success: true, game: 'valorant', data: result.data, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'valorant'); }
  });

  app.get('/api/v1/valorant/content', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'RIOT_API_KEY', 'Riot Games');
    if (missing) return missing;
    const locale = z.string().regex(/^[a-z]{2}-[A-Z]{2}$/).default('en-US').safeParse((request.query as { locale?: string }).locale);
    if (!locale.success) return sendError(reply, 400, 'INVALID_LOCALE', 'Locale must look like en-US or tr-TR.');
    try {
      const result = await cachedProvider('valorant:content:' + locale.data, 3600, () =>
        providerJson<unknown>('https://eu.api.riotgames.com/val/content/v1/contents?locale=' + encodeURIComponent(locale.data), { headers: { 'X-Riot-Token': process.env.RIOT_API_KEY! } }));
      return { success: true, game: 'valorant', data: result.data, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'valorant'); }
  });

  // FACEIT Data API: CS2 player profile on FACEIT platform (not official Valve Premier data).
  app.get('/api/v1/cs2/player/:nickname', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'FACEIT_API_KEY', 'FACEIT');
    if (missing) return missing;
    const { nickname } = request.params as { nickname: string };
    if (!/^[A-Za-z0-9_ -]{2,32}$/.test(nickname)) return sendError(reply, 400, 'INVALID_NICKNAME', 'A valid FACEIT nickname is required.');
    try {
      const result = await cachedProvider('cs2:faceit-player:' + nickname.toLowerCase(), 90, () =>
        providerJson<unknown>('https://open.faceit.com/data/v4/players?nickname=' + encodeURIComponent(nickname) + '&game=cs2', {
          headers: { Authorization: 'Bearer ' + process.env.FACEIT_API_KEY! }
        }));
      return { success: true, game: 'cs2', data: result.data, meta: { cached: result.cached, source: 'FACEIT Data API' } };
    } catch (error) { return providerFailure(request, reply, error, 'cs2'); }
  });

  // PUBG API: player resources contain recent match references; match data is retained for a limited period.
  app.get('/api/v1/pubg/player/:nickname', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'PUBG_API_KEY', 'PUBG');
    if (missing) return missing;
    const { nickname } = request.params as { nickname: string };
    const query = z.object({ platform: z.enum(['steam', 'kakao', 'console']).default('steam') }).safeParse(request.query);
    if (!query.success || !/^[A-Za-z0-9_-]{2,32}$/.test(nickname)) return sendError(reply, 400, 'VALIDATION_ERROR', 'Provide a valid PUBG nickname and platform.');
    try {
      const url = 'https://api.pubg.com/shards/' + query.data.platform + '/players?' + new URLSearchParams({ 'filter[playerNames]': nickname });
      const result = await cachedProvider('pubg:player:' + query.data.platform + ':' + nickname.toLowerCase(), 60, () =>
        providerJson<unknown>(url, { headers: { Authorization: 'Bearer ' + process.env.PUBG_API_KEY!, Accept: 'application/vnd.api+json' } }));
      return { success: true, game: 'pubg', data: result.data, meta: { cached: result.cached, platform: query.data.platform } };
    } catch (error) { return providerFailure(request, reply, error, 'pubg'); }
  });

  app.get('/api/v1/pubg/match/:platform/:matchId', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'PUBG_API_KEY', 'PUBG');
    if (missing) return missing;
    const { platform, matchId } = request.params as { platform: string; matchId: string };
    if (!['steam', 'kakao', 'console'].includes(platform) || !/^[A-Za-z0-9_-]{5,100}$/.test(matchId)) {
      return sendError(reply, 400, 'VALIDATION_ERROR', 'Provide a valid PUBG platform shard and match ID.');
    }
    try {
      const result = await cachedProvider('pubg:match:' + platform + ':' + matchId, 300, () =>
        providerJson<unknown>('https://api.pubg.com/shards/' + platform + '/matches/' + encodeURIComponent(matchId), {
          headers: { Authorization: 'Bearer ' + process.env.PUBG_API_KEY!, Accept: 'application/vnd.api+json' }
        }));
      return { success: true, game: 'pubg', data: result.data, meta: { cached: result.cached, platform } };
    } catch (error) { return providerFailure(request, reply, error, 'pubg'); }
  });

  // Bungie API: Bungie-name search and public Destiny 2 profile components.
  app.get('/api/v1/destiny2/player/:displayName/:displayNameCode', { preHandler: app.authenticateApiKey }, async (request, reply) => {
    const missing = requireProviderKey(reply, 'BUNGIE_API_KEY', 'Bungie');
    if (missing) return missing;
    const { displayName, displayNameCode } = request.params as { displayName: string; displayNameCode: string };
    if (!/^[A-Za-z0-9 _.-]{2,26}$/.test(displayName) || !/^\d{4}$/.test(displayNameCode)) {
      return sendError(reply, 400, 'INVALID_BUNGIE_NAME', 'Use a Bungie name in the form Name/1234.');
    }
    try {
      const result = await cachedProvider('destiny2:player:' + displayName.toLowerCase() + ':' + displayNameCode, 120, async () => {
        const search = await providerJson<{ Response?: Array<{ membershipId: string; membershipType: number; displayName?: string; bungieGlobalDisplayName?: string; bungieGlobalDisplayNameCode?: number }> }>(
          'https://www.bungie.net/Platform/Destiny2/SearchDestinyPlayerByBungieName/All/',
          {
            method: 'POST',
            headers: { 'X-API-Key': process.env.BUNGIE_API_KEY!, 'Content-Type': 'application/json' },
            body: JSON.stringify({ displayName, displayNameCode: Number(displayNameCode) })
          }
        );
        const membership = search.Response?.[0];
        if (!membership) throw new ProviderError(404, 'DESTINY_PLAYER_NOT_FOUND', 'The Bungie player was not found.');
        const profile = await providerJson<unknown>(
          'https://www.bungie.net/Platform/Destiny2/' + membership.membershipType + '/Profile/' + encodeURIComponent(membership.membershipId) + '/?components=100,200',
          { headers: { 'X-API-Key': process.env.BUNGIE_API_KEY! } }
        );
        return { membership, profile };
      });
      return { success: true, game: 'destiny2', data: result.data, meta: { cached: result.cached } };
    } catch (error) { return providerFailure(request, reply, error, 'destiny2'); }
  });
}
