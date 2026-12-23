import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import { extractTraceFields, log } from './logger.js';
import type { LeaderboardRow, RedisBackend } from './redisClient.js';

export type SeasonalFlagValue = 'auto' | 'advent' | 'tree' | 'labyrinth';

export interface RedisFeatureHandlerOptions {
  redis: RedisBackend;
  adminToken?: string;
  project?: string;
}

const SYNC_TTL_SEC = 90 * 24 * 60 * 60; // 90 days
const GIFT_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const MAX_PENDING_GIFTS = 10;
const MAX_JSON_BODY_BYTES = 256 * 1024;
const CODE_PREFIXES = ['PIKA', 'EEVE', 'BULB', 'CHAR', 'SQUI', 'MEW', 'SNOR', 'GENG', 'LUCA', 'TOGE'];
const VALID_SYNC_CODE_RE = /^[A-Z0-9-]{4,16}$/;
const VALID_FLAGS = new Set<SeasonalFlagValue>(['auto', 'advent', 'tree', 'labyrinth']);
const LEADERBOARD_LIMIT = 10;

function sendJson(res: ServerResponse, statusCode: number, body: unknown, headOnly = false): void {
  if (res.destroyed || res.writableEnded || res.headersSent) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (headOnly) {
    res.end();
    return;
  }
  res.end(JSON.stringify(body));
}

function readJsonBody(req: IncomingMessage, maxBytes = MAX_JSON_BODY_BYTES): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        chunks.length = 0;
        req.resume();
        fail(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => fail(new Error('STREAM_ERROR')));
  });
}

function generateSyncCode(): string {
  const prefix = CODE_PREFIXES[crypto.randomInt(0, CODE_PREFIXES.length)];
  const digits = String(crypto.randomInt(1000, 10000));
  return `${prefix}-${digits}`;
}

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Trainer';
  const cleaned = raw.replace(/[^\p{L}\p{N}\s._-]/gu, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Trainer';
}

function sanitizePlayerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(cleaned)) return null;
  return cleaned;
}

interface StoredPlayerMeta {
  nickname: string;
  avatarPokemonId: number;
}

function hydrateRows(
  rows: LeaderboardRow[],
  players: Record<string, string>,
): Array<{
  rank: number;
  playerId: string;
  nickname: string;
  avatarPokemonId: number;
  score: number;
}> {
  return rows.map((row, idx) => {
    let meta: StoredPlayerMeta = { nickname: 'Trainer', avatarPokemonId: 25 };
    const rawMeta = players[row.member];
    if (rawMeta) {
      try {
        const parsed = JSON.parse(rawMeta) as Partial<StoredPlayerMeta>;
        meta = {
          nickname: sanitizeNickname(parsed.nickname),
          avatarPokemonId:
            typeof parsed.avatarPokemonId === 'number' &&
            parsed.avatarPokemonId >= 1 &&
            parsed.avatarPokemonId <= 1025
              ? Math.floor(parsed.avatarPokemonId)
              : 25,
        };
      } catch {
        // Use fallback meta
      }
    }
    return {
      rank: idx + 1,
      playerId: row.member,
      nickname: meta.nickname,
      avatarPokemonId: meta.avatarPokemonId,
      score: row.score,
    };
  });
}

function checkAdminToken(req: IncomingMessage, expectedToken?: string): boolean {
  if (!expectedToken) return true;
  const raw = req.headers['x-admin-token'];
  const provided = Array.isArray(raw) ? raw[0] : (raw ?? '');
  if (!provided || provided.length !== expectedToken.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expectedToken));
  } catch {
    return false;
  }
}

export function createRedisFeatureHandler(options: RedisFeatureHandlerOptions) {
  const { redis, adminToken, project } = options;

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const rawUrl = req.url ?? '/';
    const [urlPath, rawQuery = ''] = rawUrl.split('?');
    const method = req.method ?? 'GET';
    const headOnly = method === 'HEAD';

    // #3 Cross-device progress sync
    if (urlPath === '/api/sync' && method === 'POST') {
      if (!redis.isReady()) {
        sendJson(res, 503, {
          error: 'REDIS_UNAVAILABLE',
          message: 'Cloud sync is unavailable because Redis is not connected.',
        });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'INVALID_JSON';
        sendJson(res, msg === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
          error: msg,
          message: msg === 'PAYLOAD_TOO_LARGE' ? 'Sync payload is too large.' : 'Invalid JSON payload.',
        });
        return true;
      }

      if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
        sendJson(res, 400, {
          error: 'INVALID_DATA',
          message: 'Expected a progress data object.',
        });
        return true;
      }

      let code = generateSyncCode();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const existing = await redis.get(`sync:profile:${code}`);
        if (existing === null) break;
        code = generateSyncCode();
      }

      const updatedAt = new Date().toISOString();
      const saved = await redis.set(
        `sync:profile:${code}`,
        JSON.stringify({ data: body.data, updatedAt }),
        SYNC_TTL_SEC,
      );

      if (!saved) {
        sendJson(res, 503, {
          error: 'REDIS_UNAVAILABLE',
          message: 'Failed to save progress to Redis.',
        });
        return true;
      }

      log('INFO', 'Created cloud sync profile', {
        route: '/api/sync',
        code,
        ...extractTraceFields(req, project),
      });
      sendJson(res, 201, { code, updatedAt });
      return true;
    }

    const syncMatch = urlPath.match(/^\/api\/sync\/([A-Za-z0-9-]+)$/);
    if (syncMatch) {
      const code = syncMatch[1].toUpperCase();
      if (!VALID_SYNC_CODE_RE.test(code)) {
        sendJson(res, 400, { error: 'INVALID_SYNC_CODE', message: 'Invalid sync code format.' });
        return true;
      }

      if (!redis.isReady()) {
        sendJson(res, 503, {
          error: 'REDIS_UNAVAILABLE',
          message: 'Cloud sync is unavailable because Redis is not connected.',
        });
        return true;
      }

      if (method === 'GET' || method === 'HEAD') {
        const raw = await redis.get(`sync:profile:${code}`);
        if (!raw) {
          sendJson(res, 404, {
            error: 'SYNC_NOT_FOUND',
            message: 'Sync code not found or expired.',
          }, headOnly);
          return true;
        }
        void redis.set(`sync:profile:${code}`, raw, SYNC_TTL_SEC);
        try {
          const parsed = JSON.parse(raw) as { data: unknown; updatedAt?: string };
          sendJson(res, 200, { code, data: parsed.data, updatedAt: parsed.updatedAt }, headOnly);
        } catch {
          sendJson(res, 500, { error: 'CORRUPT_SYNC_DATA', message: 'Stored sync data is invalid.' });
        }
        return true;
      }

      if (method === 'PUT') {
        let body: Record<string, unknown>;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'INVALID_JSON';
          sendJson(res, msg === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
            error: msg,
            message: msg === 'PAYLOAD_TOO_LARGE' ? 'Sync payload is too large.' : 'Invalid JSON payload.',
          });
          return true;
        }

        if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
          sendJson(res, 400, {
            error: 'INVALID_DATA',
            message: 'Expected a progress data object.',
          });
          return true;
        }

        const updatedAt = new Date().toISOString();
        const saved = await redis.set(
          `sync:profile:${code}`,
          JSON.stringify({ data: body.data, updatedAt }),
          SYNC_TTL_SEC,
        );
        if (!saved) {
          sendJson(res, 503, {
            error: 'REDIS_UNAVAILABLE',
            message: 'Failed to update progress in Redis.',
          });
          return true;
        }

        sendJson(res, 200, { code, updatedAt });
        return true;
      }
    }

    // #4 Workshop / family leaderboards
    if (urlPath === '/api/leaderboard') {
      if (method === 'GET' || method === 'HEAD') {
        const params = new URLSearchParams(rawQuery);
        const parsedLevel = Number(params.get('level') || '1');
        const level = Number.isFinite(parsedLevel) && parsedLevel >= 1 ? Math.floor(parsedLevel) : 1;

        if (!redis.isReady()) {
          sendJson(
            res,
            200,
            {
              enabled: false,
              level,
              quizStreak: [],
              labyrinthLevel: [],
              labyrinthSteps: [],
              memoryFlips: [],
            },
            headOnly,
          );
          return true;
        }

        const [quizRows, levelRows, stepRows, memoryRows, players] = await Promise.all([
          redis.zrevrangeWithScores('lb:quiz:streak', LEADERBOARD_LIMIT),
          redis.zrevrangeWithScores('lb:labyrinth:level', LEADERBOARD_LIMIT),
          redis.zrangeWithScores(`lb:labyrinth:steps:${level}`, LEADERBOARD_LIMIT),
          redis.zrangeWithScores(`lb:memory:flips:${level}`, LEADERBOARD_LIMIT),
          redis.hgetall('lb:players'),
        ]);
        const playerMap = players ?? {};

        sendJson(
          res,
          200,
          {
            enabled: true,
            level,
            quizStreak: hydrateRows(quizRows, playerMap),
            labyrinthLevel: hydrateRows(levelRows, playerMap),
            labyrinthSteps: hydrateRows(stepRows, playerMap),
            memoryFlips: hydrateRows(memoryRows, playerMap),
          },
          headOnly,
        );
        return true;
      }

      if (method === 'POST') {
        if (!redis.isReady()) {
          sendJson(res, 200, { ok: false, enabled: false });
          return true;
        }

        let body: Record<string, unknown>;
        try {
          body = await readJsonBody(req, 16 * 1024);
        } catch {
          sendJson(res, 400, { error: 'INVALID_JSON', message: 'Invalid leaderboard payload.' });
          return true;
        }

        const playerId = sanitizePlayerId(body.playerId);
        const category = body.category;

        if (category === 'profile') {
          if (!playerId) {
            sendJson(res, 400, { error: 'INVALID_ENTRY', message: 'Invalid playerId.' });
            return true;
          }
          const nickname = sanitizeNickname(body.nickname);
          const rawAvatar = Number(body.avatarPokemonId);
          const avatarPokemonId =
            Number.isFinite(rawAvatar) && rawAvatar >= 1 && rawAvatar <= 1025
              ? Math.floor(rawAvatar)
              : 25;
          await redis.hset(
            'lb:players',
            playerId,
            JSON.stringify({ nickname, avatarPokemonId }),
          );
          sendJson(res, 200, { ok: true, enabled: true });
          return true;
        }

        const score = Number(body.score);

        if (
          !playerId ||
          (category !== 'quizStreak' &&
            category !== 'labyrinthLevel' &&
            category !== 'labyrinthSteps' &&
            category !== 'memoryFlips') ||
          !Number.isFinite(score) ||
          score < 0
        ) {
          sendJson(res, 400, { error: 'INVALID_ENTRY', message: 'Invalid leaderboard entry.' });
          return true;
        }

        const safeScore = Math.floor(score);
        const nickname = sanitizeNickname(body.nickname);
        const rawAvatar = Number(body.avatarPokemonId);
        const avatarPokemonId =
          Number.isFinite(rawAvatar) && rawAvatar >= 1 && rawAvatar <= 1025
            ? Math.floor(rawAvatar)
            : 25;

        await redis.hset(
          'lb:players',
          playerId,
          JSON.stringify({ nickname, avatarPokemonId }),
        );

        if (category === 'quizStreak') {
          await redis.zaddMax('lb:quiz:streak', safeScore, playerId);
        } else if (category === 'labyrinthLevel') {
          await redis.zaddMax('lb:labyrinth:level', safeScore, playerId);
        } else if (category === 'memoryFlips') {
          const rawLevel = Number(body.level);
          const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.floor(rawLevel) : 1;
          if (safeScore >= 1) {
            await redis.zaddMin(`lb:memory:flips:${level}`, safeScore, playerId);
          }
        } else {
          const rawLevel = Number(body.level);
          const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.floor(rawLevel) : 1;
          if (safeScore >= 1) {
            await redis.zaddMin(`lb:labyrinth:steps:${level}`, safeScore, playerId);
          }
        }

        sendJson(res, 200, { ok: true, enabled: true });
        return true;
      }
    }

    // #5 Runtime seasonal feature flags
    if (urlPath === '/api/flags') {
      if (method === 'GET' || method === 'HEAD') {
        const connected = redis.isReady();
        const stored = connected ? await redis.get('flags:seasonalPhase') : null;
        const isValid = stored && VALID_FLAGS.has(stored as SeasonalFlagValue);
        sendJson(
          res,
          200,
          {
            seasonalPhase: (isValid ? stored : 'auto') as SeasonalFlagValue,
            source: isValid ? 'redis' : 'default',
            redisConnected: connected,
          },
          headOnly,
        );
        return true;
      }

      if (method === 'PUT') {
        if (!checkAdminToken(req, adminToken)) {
          sendJson(res, 401, {
            error: 'UNAUTHORIZED',
            message: 'Valid X-Admin-Token header is required to update feature flags.',
          });
          return true;
        }

        if (!redis.isReady()) {
          sendJson(res, 503, {
            error: 'REDIS_UNAVAILABLE',
            message: 'Feature flags require an active Redis connection.',
          });
          return true;
        }

        let body: Record<string, unknown>;
        try {
          body = await readJsonBody(req, 4 * 1024);
        } catch {
          sendJson(res, 400, { error: 'INVALID_JSON', message: 'Invalid JSON payload.' });
          return true;
        }

        const nextPhase = body.seasonalPhase;
        if (typeof nextPhase !== 'string' || !VALID_FLAGS.has(nextPhase as SeasonalFlagValue)) {
          sendJson(res, 400, {
            error: 'INVALID_FLAG_VALUE',
            message: 'seasonalPhase must be one of: auto, advent, tree, labyrinth.',
          });
          return true;
        }

        if (nextPhase === 'auto') {
          await redis.del('flags:seasonalPhase');
        } else {
          await redis.set('flags:seasonalPhase', nextPhase);
        }

        log('INFO', 'Updated runtime seasonal flag', {
          route: '/api/flags',
          seasonalPhase: nextPhase,
          ...extractTraceFields(req, project),
        });
        sendJson(res, 200, {
          seasonalPhase: nextPhase as SeasonalFlagValue,
          source: 'redis',
          redisConnected: true,
        });
        return true;
      }
    }

    // #6 Redis gift box (send & claim wrapped Pokémon/treat gifts across sync codes)
    if (urlPath === '/api/gifts' && method === 'POST') {
      if (!redis.isReady()) {
        sendJson(res, 503, {
          error: 'REDIS_UNAVAILABLE',
          message: 'Gift Box requires an active Redis connection.',
        });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req, 16 * 1024);
      } catch {
        sendJson(res, 400, { error: 'INVALID_JSON', message: 'Invalid gift payload.' });
        return true;
      }

      const toCode = typeof body.toCode === 'string' ? body.toCode.trim().toUpperCase() : '';
      if (!VALID_SYNC_CODE_RE.test(toCode)) {
        sendJson(res, 400, { error: 'INVALID_SYNC_CODE', message: 'Invalid recipient sync code.' });
        return true;
      }

      const kind = body.kind === 'treat' ? 'treat' : body.kind === 'pokemon' ? 'pokemon' : null;
      if (!kind) {
        sendJson(res, 400, { error: 'INVALID_GIFT_KIND', message: 'kind must be pokemon or treat.' });
        return true;
      }

      const pokemonId =
        typeof body.pokemonId === 'number' && body.pokemonId >= 1 && body.pokemonId <= 1025
          ? Math.floor(body.pokemonId)
          : undefined;
      const treatId =
        typeof body.treatId === 'string' && /^[a-z0-9-]{2,40}$/i.test(body.treatId)
          ? body.treatId
          : undefined;

      if (kind === 'pokemon' && !pokemonId) {
        sendJson(res, 400, { error: 'INVALID_POKEMON', message: 'Valid pokemonId required.' });
        return true;
      }
      if (kind === 'treat' && !treatId) {
        sendJson(res, 400, { error: 'INVALID_TREAT', message: 'Valid treatId required.' });
        return true;
      }

      const inboxKey = `gifts:inbox:${toCode}`;
      const existingRaw = await redis.get(inboxKey);
      let inbox: Array<Record<string, unknown>> = [];
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw);
          if (Array.isArray(parsed)) inbox = parsed;
        } catch {
          inbox = [];
        }
      }

      const giftId = `gift-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
      const gift = {
        id: giftId,
        fromName: sanitizeNickname(body.fromName),
        kind,
        pokemonId,
        treatId,
        sentAt: new Date().toISOString(),
      };

      const nextInbox = [gift, ...inbox].slice(0, MAX_PENDING_GIFTS);
      const saved = await redis.set(inboxKey, JSON.stringify(nextInbox), GIFT_TTL_SEC);
      if (!saved) {
        sendJson(res, 503, { error: 'REDIS_UNAVAILABLE', message: 'Failed to deliver gift.' });
        return true;
      }

      log('INFO', 'Delivered gift via Redis', {
        route: '/api/gifts',
        toCode,
        kind,
        ...extractTraceFields(req, project),
      });
      sendJson(res, 201, { ok: true, giftId, gift });
      return true;
    }

    const giftGetMatch = urlPath.match(/^\/api\/gifts\/([A-Za-z0-9-]+)$/);
    if (giftGetMatch && (method === 'GET' || method === 'HEAD')) {
      const code = giftGetMatch[1].toUpperCase();
      if (!VALID_SYNC_CODE_RE.test(code)) {
        sendJson(res, 400, { error: 'INVALID_SYNC_CODE', message: 'Invalid sync code.' });
        return true;
      }
      if (!redis.isReady()) {
        sendJson(res, 200, { enabled: false, gifts: [] }, headOnly);
        return true;
      }
      const raw = await redis.get(`gifts:inbox:${code}`);
      let gifts: Array<Record<string, unknown>> = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) gifts = parsed;
        } catch {
          gifts = [];
        }
      }
      sendJson(res, 200, { enabled: true, gifts }, headOnly);
      return true;
    }

    const giftClaimMatch = urlPath.match(/^\/api\/gifts\/([A-Za-z0-9-]+)\/claim$/);
    if (giftClaimMatch && method === 'POST') {
      const code = giftClaimMatch[1].toUpperCase();
      if (!VALID_SYNC_CODE_RE.test(code)) {
        sendJson(res, 400, { error: 'INVALID_SYNC_CODE', message: 'Invalid sync code.' });
        return true;
      }
      if (!redis.isReady()) {
        sendJson(res, 503, { error: 'REDIS_UNAVAILABLE', message: 'Redis is not connected.' });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req, 8 * 1024);
      } catch {
        sendJson(res, 400, { error: 'INVALID_JSON', message: 'Invalid JSON payload.' });
        return true;
      }

      const giftId = typeof body.giftId === 'string' ? body.giftId : '';
      const inboxKey = `gifts:inbox:${code}`;
      const raw = await redis.get(inboxKey);
      let inbox: Array<Record<string, unknown>> = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) inbox = parsed;
        } catch {
          inbox = [];
        }
      }

      const idx = inbox.findIndex((item) => item && item.id === giftId);
      if (idx === -1) {
        sendJson(res, 404, { error: 'GIFT_NOT_FOUND', message: 'Gift already claimed or not found.' });
        return true;
      }

      const [claimed] = inbox.splice(idx, 1);
      if (inbox.length === 0) {
        await redis.del(inboxKey);
      } else {
        await redis.set(inboxKey, JSON.stringify(inbox), GIFT_TTL_SEC);
      }

      sendJson(res, 200, { ok: true, gift: claimed });
      return true;
    }

    return false;
  };

  return { handle };
}
