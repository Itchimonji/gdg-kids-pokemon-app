import { Redis, type RedisOptions } from 'ioredis';
import { log } from './logger.js';

export type RedisMode = 'standalone' | 'sentinel';

export interface SentinelEndpoint {
  host: string;
  port: number;
}

export interface RedisConfig {
  enabled: boolean;
  mode: RedisMode;
  url: string;
  sentinels: SentinelEndpoint[];
  masterName: string;
  password?: string;
  db: number;
  keyPrefix: string;
  connectTimeoutMs: number;
}

export interface LeaderboardRow {
  member: string;
  score: number;
}

export interface RedisBackend {
  enabled: boolean;
  mode: RedisMode | 'disabled';
  isReady: () => boolean;
  ping: () => Promise<{ ok: boolean; latencyMs?: number }>;
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string, ttlSec?: number) => Promise<boolean>;
  del: (key: string) => Promise<boolean>;
  getBuffer: (key: string) => Promise<Buffer | null>;
  setBuffer: (key: string, value: Buffer, ttlSec?: number) => Promise<boolean>;
  incrWithTtl: (key: string, ttlSec: number) => Promise<number | null>;
  zaddMax: (key: string, score: number, member: string) => Promise<boolean>;
  zaddMin: (key: string, score: number, member: string) => Promise<boolean>;
  zrevrangeWithScores: (key: string, limit: number) => Promise<LeaderboardRow[]>;
  zrangeWithScores: (key: string, limit: number) => Promise<LeaderboardRow[]>;
  hset: (key: string, field: string, value: string) => Promise<boolean>;
  hgetall: (key: string) => Promise<Record<string, string> | null>;
  close: () => Promise<void>;
}

const DEFAULT_MASTER_NAME = 'mymaster';
const DEFAULT_KEY_PREFIX = 'pokebuddy:';
const DEFAULT_CONNECT_TIMEOUT_MS = 3_000;
const ERROR_LOG_THROTTLE_MS = 30_000;

export function parseSentinels(raw: string): SentinelEndpoint[] {
  const result: SentinelEndpoint[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.lastIndexOf(':');
    if (colonIdx <= 0) {
      result.push({ host: trimmed, port: 26379 });
      continue;
    }
    const host = trimmed.slice(0, colonIdx).replace(/^\[|\]$/g, '').trim();
    const port = Number(trimmed.slice(colonIdx + 1));
    if (!host) continue;
    result.push({
      host,
      port: Number.isFinite(port) && port >= 1 && port <= 65535 ? Math.floor(port) : 26379,
    });
  }
  return result;
}

function stripInlineComment(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/\s+#.*$/, '').trim();
}

export function resolveRedisConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): RedisConfig {
  const enabledVal = stripInlineComment(env.REDIS_ENABLED);
  const enabled = enabledVal === 'true' || enabledVal === '1';
  const rawMode = stripInlineComment(env.REDIS_MODE).toLowerCase() || 'standalone';
  const mode: RedisMode = rawMode === 'sentinel' ? 'sentinel' : 'standalone';
  const url = stripInlineComment(env.REDIS_URL) || 'redis://127.0.0.1:6379';
  const sentinels = parseSentinels(stripInlineComment(env.REDIS_SENTINELS));
  const masterName = stripInlineComment(env.REDIS_MASTER_NAME) || DEFAULT_MASTER_NAME;
  const rawPassword = env.REDIS_PASSWORD ?? '';
  const password = rawPassword.length > 0 ? rawPassword : undefined;

  const parsedDb = Number(stripInlineComment(env.REDIS_DB));
  const db =
    Number.isFinite(parsedDb) && parsedDb >= 0 && parsedDb <= 15
      ? Math.floor(parsedDb)
      : 0;

  const rawPrefix = stripInlineComment(env.REDIS_KEY_PREFIX);
  const keyPrefix = rawPrefix.length > 0 ? rawPrefix : DEFAULT_KEY_PREFIX;

  const parsedTimeout = Number(stripInlineComment(env.REDIS_CONNECT_TIMEOUT_MS));
  const connectTimeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 200
      ? Math.floor(parsedTimeout)
      : DEFAULT_CONNECT_TIMEOUT_MS;

  return {
    enabled,
    mode,
    url,
    sentinels,
    masterName,
    password,
    db,
    keyPrefix,
    connectTimeoutMs,
  };
}

export function createDisabledRedisBackend(): RedisBackend {
  return {
    enabled: false,
    mode: 'disabled',
    isReady: () => false,
    ping: async () => ({ ok: false }),
    get: async () => null,
    set: async () => false,
    del: async () => false,
    getBuffer: async () => null,
    setBuffer: async () => false,
    incrWithTtl: async () => null,
    zaddMax: async () => false,
    zaddMin: async () => false,
    zrevrangeWithScores: async () => [],
    zrangeWithScores: async () => [],
    hset: async () => false,
    hgetall: async () => null,
    close: async () => {},
  };
}

function parseZsetPairs(flat: string[]): LeaderboardRow[] {
  const rows: LeaderboardRow[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const score = Number(flat[i + 1]);
    if (Number.isFinite(score)) {
      rows.push({ member: flat[i], score });
    }
  }
  return rows;
}

export function createRedisClient(config: RedisConfig, project?: string): RedisBackend {
  if (!config.enabled) {
    return createDisabledRedisBackend();
  }

  if (config.mode === 'sentinel' && config.sentinels.length === 0) {
    log('WARNING', 'REDIS_MODE=sentinel requires REDIS_SENTINELS; running without Redis', {
      project,
    });
    return createDisabledRedisBackend();
  }

  const commonOptions: RedisOptions = {
    password: config.password,
    db: config.db,
    connectTimeout: config.connectTimeoutMs,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (times) => Math.min(times * 500, 10_000),
    lazyConnect: false,
  };

  let client: Redis;
  if (config.mode === 'sentinel') {
    client = new Redis({
      sentinels: config.sentinels,
      name: config.masterName,
      ...commonOptions,
    });
  } else {
    client = new Redis(config.url, commonOptions);
  }

  let lastErrorLogAt = 0;
  client.on('ready', () => {
    log('INFO', 'Redis connection ready', {
      mode: config.mode,
      db: config.db,
      masterName: config.mode === 'sentinel' ? config.masterName : undefined,
      project,
    });
  });

  client.on('error', (err) => {
    const now = Date.now();
    if (now - lastErrorLogAt >= ERROR_LOG_THROTTLE_MS) {
      lastErrorLogAt = now;
      log('WARNING', 'Redis client error (falling back to local memory)', {
        mode: config.mode,
        error: err instanceof Error ? err.message : String(err),
        project,
      });
    }
  });

  const prefix = (key: string) => `${config.keyPrefix}${key}`;
  const isReady = () => client.status === 'ready';

  return {
    enabled: true,
    mode: config.mode,
    isReady,
    async ping() {
      if (!isReady()) return { ok: false };
      const started = Date.now();
      try {
        const pong = await client.ping();
        return { ok: pong === 'PONG', latencyMs: Date.now() - started };
      } catch {
        return { ok: false };
      }
    },
    async get(key) {
      if (!isReady()) return null;
      try {
        return await client.get(prefix(key));
      } catch {
        return null;
      }
    },
    async set(key, value, ttlSec) {
      if (!isReady()) return false;
      try {
        if (typeof ttlSec === 'number' && ttlSec > 0) {
          await client.set(prefix(key), value, 'EX', Math.floor(ttlSec));
        } else {
          await client.set(prefix(key), value);
        }
        return true;
      } catch {
        return false;
      }
    },
    async del(key) {
      if (!isReady()) return false;
      try {
        await client.del(prefix(key));
        return true;
      } catch {
        return false;
      }
    },
    async getBuffer(key) {
      if (!isReady()) return null;
      try {
        return await client.getBuffer(prefix(key));
      } catch {
        return null;
      }
    },
    async setBuffer(key, value, ttlSec) {
      if (!isReady()) return false;
      try {
        if (typeof ttlSec === 'number' && ttlSec > 0) {
          await client.set(prefix(key), value, 'EX', Math.floor(ttlSec));
        } else {
          await client.set(prefix(key), value);
        }
        return true;
      } catch {
        return false;
      }
    },
    async incrWithTtl(key, ttlSec) {
      if (!isReady()) return null;
      const fullKey = prefix(key);
      const ttl = Math.max(1, Math.floor(ttlSec));
      try {
        const count = await client.incr(fullKey);
        if (count === 1) {
          await client.expire(fullKey, ttl);
        }
        return count;
      } catch {
        return null;
      }
    },
    async zaddMax(key, score, member) {
      if (!isReady()) return false;
      const fullKey = prefix(key);
      try {
        const existing = await client.zscore(fullKey, member);
        if (existing === null || score > Number(existing)) {
          await client.zadd(fullKey, score, member);
        }
        return true;
      } catch {
        return false;
      }
    },
    async zaddMin(key, score, member) {
      if (!isReady()) return false;
      const fullKey = prefix(key);
      try {
        const existing = await client.zscore(fullKey, member);
        if (existing === null || score < Number(existing)) {
          await client.zadd(fullKey, score, member);
        }
        return true;
      } catch {
        return false;
      }
    },
    async zrevrangeWithScores(key, limit) {
      if (!isReady()) return [];
      try {
        const flat = await client.zrevrange(prefix(key), 0, Math.max(0, limit - 1), 'WITHSCORES');
        return parseZsetPairs(flat);
      } catch {
        return [];
      }
    },
    async zrangeWithScores(key, limit) {
      if (!isReady()) return [];
      try {
        const flat = await client.zrange(prefix(key), 0, Math.max(0, limit - 1), 'WITHSCORES');
        return parseZsetPairs(flat);
      } catch {
        return [];
      }
    },
    async hset(key, field, value) {
      if (!isReady()) return false;
      try {
        await client.hset(prefix(key), field, value);
        return true;
      } catch {
        return false;
      }
    },
    async hgetall(key) {
      if (!isReady()) return null;
      try {
        return await client.hgetall(prefix(key));
      } catch {
        return null;
      }
    },
    async close() {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    },
  };
}

/**
 * In-memory RedisBackend implementation for automated unit and contract tests.
 */
export function createMemoryRedisBackend(initialReady = true): RedisBackend & {
  setReady: (ready: boolean) => void;
} {
  let ready = initialReady;
  const strings = new Map<string, { value: string; expiresAt?: number }>();
  const buffers = new Map<string, { value: Buffer; expiresAt?: number }>();
  const counters = new Map<string, { value: number; expiresAt?: number }>();
  const zsets = new Map<string, Map<string, number>>();
  const hashes = new Map<string, Map<string, string>>();

  const expired = (expiresAt?: number) => typeof expiresAt === 'number' && Date.now() >= expiresAt;

  return {
    enabled: true,
    mode: 'standalone',
    setReady(nextReady: boolean) {
      ready = nextReady;
    },
    isReady: () => ready,
    async ping() {
      return ready ? { ok: true, latencyMs: 1 } : { ok: false };
    },
    async get(key) {
      if (!ready) return null;
      const entry = strings.get(key);
      if (!entry) return null;
      if (expired(entry.expiresAt)) {
        strings.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttlSec) {
      if (!ready) return false;
      strings.set(key, {
        value,
        expiresAt: ttlSec && ttlSec > 0 ? Date.now() + ttlSec * 1000 : undefined,
      });
      return true;
    },
    async del(key) {
      if (!ready) return false;
      strings.delete(key);
      buffers.delete(key);
      counters.delete(key);
      return true;
    },
    async getBuffer(key) {
      if (!ready) return null;
      const entry = buffers.get(key);
      if (!entry) return null;
      if (expired(entry.expiresAt)) {
        buffers.delete(key);
        return null;
      }
      return Buffer.from(entry.value);
    },
    async setBuffer(key, value, ttlSec) {
      if (!ready) return false;
      buffers.set(key, {
        value: Buffer.from(value),
        expiresAt: ttlSec && ttlSec > 0 ? Date.now() + ttlSec * 1000 : undefined,
      });
      return true;
    },
    async incrWithTtl(key, ttlSec) {
      if (!ready) return null;
      const existing = counters.get(key);
      if (!existing || expired(existing.expiresAt)) {
        counters.set(key, { value: 1, expiresAt: Date.now() + ttlSec * 1000 });
        return 1;
      }
      existing.value += 1;
      return existing.value;
    },
    async zaddMax(key, score, member) {
      if (!ready) return false;
      let set = zsets.get(key);
      if (!set) {
        set = new Map();
        zsets.set(key, set);
      }
      const prev = set.get(member);
      if (prev === undefined || score > prev) {
        set.set(member, score);
      }
      return true;
    },
    async zaddMin(key, score, member) {
      if (!ready) return false;
      let set = zsets.get(key);
      if (!set) {
        set = new Map();
        zsets.set(key, set);
      }
      const prev = set.get(member);
      if (prev === undefined || score < prev) {
        set.set(member, score);
      }
      return true;
    },
    async zrevrangeWithScores(key, limit) {
      if (!ready) return [];
      const set = zsets.get(key);
      if (!set) return [];
      return Array.from(set.entries())
        .map(([member, score]) => ({ member, score }))
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.max(0, limit));
    },
    async zrangeWithScores(key, limit) {
      if (!ready) return [];
      const set = zsets.get(key);
      if (!set) return [];
      return Array.from(set.entries())
        .map(([member, score]) => ({ member, score }))
        .sort((a, b) => a.score - b.score)
        .slice(0, Math.max(0, limit));
    },
    async hset(key, field, value) {
      if (!ready) return false;
      let map = hashes.get(key);
      if (!map) {
        map = new Map();
        hashes.set(key, map);
      }
      map.set(field, value);
      return true;
    },
    async hgetall(key) {
      if (!ready) return null;
      const map = hashes.get(key);
      if (!map) return {};
      return Object.fromEntries(map.entries());
    },
    async close() {
      ready = false;
    },
  };
}
