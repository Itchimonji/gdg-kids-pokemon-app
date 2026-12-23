import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractTraceFields, log } from './logger.js';
import type { RedisBackend } from './redisClient.js';

export interface AssetProxyOptions {
  maxEntries?: number;
  maxBytes?: number;
  maxSingleEntryBytes?: number;
  maxConcurrentFetches?: number;
  negativeCacheTtlMs?: number;
  maxNegativeEntries?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  project?: string;
  redis?: RedisBackend;
  redisAssetTtlSec?: number;
  redisNegativeTtlSec?: number;
}

interface CacheEntry {
  body: Buffer;
  contentType: string;
  etag: string;
}

interface ResolvedAsset {
  upstreamUrl: string;
  fallbackUrl: string;
  contentType: string;
  cacheKey: string;
}

type UpstreamOutcome =
  | { kind: 'ok'; entry: CacheEntry }
  | { kind: 'not-found' }
  | { kind: 'oversized' }
  | { kind: 'timeout' }
  | { kind: 'error'; upstreamStatus?: number };

const DEFAULT_MAX_ENTRIES = 512;
const DEFAULT_MAX_BYTES = 32 * 1024 * 1024;
const DEFAULT_MAX_SINGLE_ENTRY_BYTES = 2 * 1024 * 1024;
const DEFAULT_MAX_CONCURRENT_FETCHES = 8;
const DEFAULT_NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_NEGATIVE_ENTRIES = 512;
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_REDIS_ASSET_TTL_SEC = 7 * 24 * 60 * 60;
const DEFAULT_REDIS_NEGATIVE_TTL_SEC = 5 * 60;
const USER_AGENT = 'PokeBuddy/1.0';

function packCacheEntry(entry: CacheEntry): Buffer {
  const meta = Buffer.from(
    JSON.stringify({ contentType: entry.contentType, etag: entry.etag }),
    'utf8',
  );
  const header = Buffer.allocUnsafe(4);
  header.writeUInt32BE(meta.byteLength, 0);
  return Buffer.concat([header, meta, entry.body]);
}

function unpackCacheEntry(raw: Buffer | null): CacheEntry | null {
  if (!raw || raw.byteLength < 6) return null;
  const metaLen = raw.readUInt32BE(0);
  if (metaLen === 0 || 4 + metaLen >= raw.byteLength) return null;
  try {
    const meta = JSON.parse(raw.subarray(4, 4 + metaLen).toString('utf8')) as {
      contentType?: string;
      etag?: string;
    };
    if (typeof meta.contentType !== 'string' || typeof meta.etag !== 'string') return null;
    return {
      contentType: meta.contentType,
      etag: meta.etag,
      body: raw.subarray(4 + metaLen),
    };
  } catch {
    return null;
  }
}

const SPRITE_VARIANTS: Record<string, (id: string) => { primary: string; fallback: string }> = {
  artwork: (id) => ({
    primary: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
    fallback: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${id}.png`,
  }),
  'artwork-shiny': (id) => ({
    primary: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`,
    fallback: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/shiny/${id}.png`,
  }),
  sprite: (id) => ({
    primary: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
    fallback: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${id}.png`,
  }),
  'sprite-shiny': (id) => ({
    primary: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`,
    fallback: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/shiny/${id}.png`,
  }),
};

const CRY_TRACKS = new Set(['latest', 'legacy']);

function resolveAsset(urlPath: string): ResolvedAsset | null {
  const spriteMatch = urlPath.match(/^\/api\/assets\/sprite\/([a-z-]+)\/(\d{1,5})\.png$/);
  if (spriteMatch) {
    const [, variant, id] = spriteMatch;
    const builder = SPRITE_VARIANTS[variant];
    if (!builder) return null;
    const urls = builder(id);
    return {
      upstreamUrl: urls.primary,
      fallbackUrl: urls.fallback,
      contentType: 'image/png',
      cacheKey: `sprite:${variant}:${id}`,
    };
  }

  const cryMatch = urlPath.match(/^\/api\/assets\/cry\/([a-z]+)\/(\d{1,5})\.ogg$/);
  if (cryMatch) {
    const [, track, id] = cryMatch;
    if (!CRY_TRACKS.has(track)) return null;
    return {
      upstreamUrl: `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/${track}/${id}.ogg`,
      fallbackUrl: `https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/${track}/${id}.ogg`,
      contentType: 'audio/ogg',
      cacheKey: `cry:${track}:${id}`,
    };
  }

  return null;
}

function canWriteResponse(res: ServerResponse): boolean {
  return !res.destroyed && !res.writableEnded && !res.headersSent;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  if (!canWriteResponse(res)) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function sendAsset(
  req: IncomingMessage,
  res: ServerResponse,
  entry: CacheEntry,
  headOnly: boolean,
): void {
  if (!canWriteResponse(res)) return;
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('ETag', entry.etag);

  const ifNoneMatch = req.headers['if-none-match'];
  if (typeof ifNoneMatch === 'string' && ifNoneMatch.split(',').some((tag) => tag.trim() === entry.etag)) {
    res.statusCode = 304;
    res.end();
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Content-Length', String(entry.body.byteLength));
  if (headOnly) {
    res.end();
    return;
  }
  res.end(entry.body);
}

function sendNotFound(res: ServerResponse): void {
  if (!canWriteResponse(res)) return;
  res.statusCode = 404;
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.end('Not Found');
}

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'AbortError' ||
    err.name === 'TimeoutError' ||
    err.message.toLowerCase().includes('timeout') ||
    err.message.toLowerCase().includes('aborted')
  );
}

async function readBodyWithLimit(
  upstream: Response,
  maxBytes: number,
): Promise<{ kind: 'ok'; body: Buffer } | { kind: 'oversized' }> {
  const declaredLengthHeader = upstream.headers.get('content-length');
  if (declaredLengthHeader) {
    const declaredLength = Number(declaredLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      await upstream.body?.cancel().catch(() => {});
      return { kind: 'oversized' };
    }
  }

  if (!upstream.body) {
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      return { kind: 'oversized' };
    }
    return { kind: 'ok', body: buf };
  }

  const reader = upstream.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { kind: 'oversized' };
      }
      chunks.push(value);
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }

  return { kind: 'ok', body: Buffer.concat(chunks, total) };
}

export function createAssetProxyHandler(
  options: AssetProxyOptions = {},
): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxSingleEntryBytes = options.maxSingleEntryBytes ?? DEFAULT_MAX_SINGLE_ENTRY_BYTES;
  const maxConcurrentFetches = Math.max(1, options.maxConcurrentFetches ?? DEFAULT_MAX_CONCURRENT_FETCHES);
  const negativeCacheTtlMs = options.negativeCacheTtlMs ?? DEFAULT_NEGATIVE_CACHE_TTL_MS;
  const maxNegativeEntries = options.maxNegativeEntries ?? DEFAULT_MAX_NEGATIVE_ENTRIES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;
  const project = options.project;
  const redis = options.redis;
  const parsedRedisAssetTtl = Number(process.env.REDIS_ASSET_TTL_SEC);
  const redisAssetTtlSec =
    options.redisAssetTtlSec ??
    (Number.isFinite(parsedRedisAssetTtl) && parsedRedisAssetTtl > 0
      ? Math.floor(parsedRedisAssetTtl)
      : DEFAULT_REDIS_ASSET_TTL_SEC);
  const redisNegativeTtlSec = options.redisNegativeTtlSec ?? DEFAULT_REDIS_NEGATIVE_TTL_SEC;

  const cache = new Map<string, CacheEntry>();
  const notFoundCache = new Map<string, number>();
  const inFlight = new Map<string, Promise<UpstreamOutcome>>();
  const queue: Array<() => void> = [];
  let activeFetches = 0;
  let totalBytes = 0;

  const acquireSlot = async (): Promise<void> => {
    if (activeFetches < maxConcurrentFetches) {
      activeFetches += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      queue.push(() => {
        activeFetches += 1;
        resolve();
      });
    });
  };

  const releaseSlot = (): void => {
    activeFetches = Math.max(0, activeFetches - 1);
    const next = queue.shift();
    if (next) next();
  };

  const getCached = (key: string): CacheEntry | undefined => {
    const existing = cache.get(key);
    if (!existing) return undefined;
    cache.delete(key);
    cache.set(key, existing);
    return existing;
  };

  const setCached = (key: string, entry: CacheEntry): void => {
    if (entry.body.byteLength > maxSingleEntryBytes || entry.body.byteLength > maxBytes) {
      return;
    }

    const existing = cache.get(key);
    if (existing) {
      totalBytes -= existing.body.byteLength;
      cache.delete(key);
    }

    cache.set(key, entry);
    totalBytes += entry.body.byteLength;

    while (cache.size > maxEntries || totalBytes > maxBytes) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = cache.get(oldestKey);
      if (oldest) {
        totalBytes -= oldest.body.byteLength;
      }
      cache.delete(oldestKey);
    }
  };

  const isNegativeCached = (key: string): boolean => {
    const expiresAt = notFoundCache.get(key);
    if (expiresAt === undefined) return false;
    if (Date.now() >= expiresAt) {
      notFoundCache.delete(key);
      return false;
    }
    notFoundCache.delete(key);
    notFoundCache.set(key, expiresAt);
    return true;
  };

  const setNegativeCached = (key: string): void => {
    if (negativeCacheTtlMs <= 0 || maxNegativeEntries <= 0) return;
    notFoundCache.delete(key);
    notFoundCache.set(key, Date.now() + negativeCacheTtlMs);
    while (notFoundCache.size > maxNegativeEntries) {
      const oldestKey = notFoundCache.keys().next().value;
      if (oldestKey === undefined) break;
      notFoundCache.delete(oldestKey);
    }
  };

  const fetchSingleUrl = async (
    url: string,
    contentType: string,
    cacheKey: string,
  ): Promise<UpstreamOutcome> => {
    const upstream = await fetchFn(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (upstream.status === 404) {
      await upstream.body?.cancel().catch(() => {});
      return { kind: 'not-found' };
    }

    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {});
      return { kind: 'error', upstreamStatus: upstream.status };
    }

    const bodyResult = await readBodyWithLimit(upstream, maxSingleEntryBytes);
    if (bodyResult.kind === 'oversized') {
      return { kind: 'oversized' };
    }

    return {
      kind: 'ok',
      entry: {
        body: bodyResult.body,
        contentType,
        etag: `W/"${cacheKey}-${bodyResult.body.byteLength}"`,
      },
    };
  };

  const fetchWithFallback = async (
    resolved: ResolvedAsset,
    req: IncomingMessage,
    urlPath: string,
  ): Promise<UpstreamOutcome> => {
    await acquireSlot();
    try {
      let outcome: UpstreamOutcome;
      try {
        outcome = await fetchSingleUrl(resolved.upstreamUrl, resolved.contentType, resolved.cacheKey);
      } catch (err) {
        if (isTimeoutError(err)) {
          log('WARNING', 'Upstream asset fetch timed out', {
            route: urlPath,
            error: err instanceof Error ? err.message : 'TIMEOUT',
            ...extractTraceFields(req, project),
          });
          return { kind: 'timeout' };
        }
        log('WARNING', 'Primary upstream asset fetch failed, trying mirror', {
          route: urlPath,
          error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
          ...extractTraceFields(req, project),
        });
        outcome = { kind: 'error' };
      }

      if (outcome.kind === 'error' && resolved.fallbackUrl !== resolved.upstreamUrl) {
        try {
          const fallbackOutcome = await fetchSingleUrl(
            resolved.fallbackUrl,
            resolved.contentType,
            resolved.cacheKey,
          );
          if (fallbackOutcome.kind === 'ok' || fallbackOutcome.kind === 'oversized') {
            return fallbackOutcome;
          }
          if (fallbackOutcome.kind === 'timeout') {
            return fallbackOutcome;
          }
          if (fallbackOutcome.kind === 'error') {
            outcome = fallbackOutcome;
          }
        } catch (err) {
          if (isTimeoutError(err)) {
            log('WARNING', 'Fallback upstream asset fetch timed out', {
              route: urlPath,
              error: err instanceof Error ? err.message : 'TIMEOUT',
              ...extractTraceFields(req, project),
            });
            return { kind: 'timeout' };
          }
          log('WARNING', 'Fallback upstream asset fetch error', {
            route: urlPath,
            error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
            ...extractTraceFields(req, project),
          });
        }
      }

      if (outcome.kind === 'error') {
        log('WARNING', 'Upstream asset fetch failed', {
          route: urlPath,
          upstreamStatus: outcome.upstreamStatus,
          ...extractTraceFields(req, project),
        });
      }

      return outcome;
    } finally {
      releaseSlot();
    }
  };

  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (!urlPath.startsWith('/api/assets/')) {
      return false;
    }

    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      if (canWriteResponse(res)) {
        res.statusCode = 405;
        res.setHeader('Allow', 'GET, HEAD');
        res.end('Method Not Allowed');
      }
      return true;
    }

    const resolved = resolveAsset(urlPath);
    if (!resolved) {
      sendJson(res, 400, {
        error: 'INVALID_ASSET_PATH',
        message: 'Invalid asset path.',
      });
      return true;
    }

    const headOnly = method === 'HEAD';
    const cached = getCached(resolved.cacheKey);
    if (cached) {
      if (canWriteResponse(res)) res.setHeader('X-Cache', 'HIT-L1');
      sendAsset(req, res, cached, headOnly);
      return true;
    }

    if (isNegativeCached(resolved.cacheKey)) {
      if (canWriteResponse(res)) res.setHeader('X-Cache', 'HIT-L1-404');
      sendNotFound(res);
      return true;
    }

    if (redis?.isReady()) {
      const negHit = await redis.get(`asset:404:${resolved.cacheKey}`);
      if (negHit === '1') {
        setNegativeCached(resolved.cacheKey);
        if (canWriteResponse(res)) res.setHeader('X-Cache', 'HIT-REDIS-404');
        sendNotFound(res);
        return true;
      }

      const redisPacked = await redis.getBuffer(`asset:bin:${resolved.cacheKey}`);
      const redisEntry = unpackCacheEntry(redisPacked);
      if (redisEntry) {
        setCached(resolved.cacheKey, redisEntry);
        if (canWriteResponse(res)) res.setHeader('X-Cache', 'HIT-REDIS');
        sendAsset(req, res, redisEntry, headOnly);
        return true;
      }
    }

    let pending = inFlight.get(resolved.cacheKey);
    if (!pending) {
      pending = fetchWithFallback(resolved, req, urlPath).then((outcome) => {
        if (outcome.kind === 'ok') {
          setCached(resolved.cacheKey, outcome.entry);
          if (redis?.isReady() && outcome.entry.body.byteLength <= maxSingleEntryBytes) {
            void redis.setBuffer(
              `asset:bin:${resolved.cacheKey}`,
              packCacheEntry(outcome.entry),
              redisAssetTtlSec,
            );
          }
        } else if (outcome.kind === 'not-found') {
          setNegativeCached(resolved.cacheKey);
          if (redis?.isReady()) {
            void redis.set(`asset:404:${resolved.cacheKey}`, '1', redisNegativeTtlSec);
          }
        }
        return outcome;
      }).finally(() => {
        inFlight.delete(resolved.cacheKey);
      });
      inFlight.set(resolved.cacheKey, pending);
    }

    const outcome = await pending;
    if (!canWriteResponse(res)) {
      return true;
    }

    if (outcome.kind === 'ok') {
      res.setHeader('X-Cache', 'MISS');
      sendAsset(req, res, outcome.entry, headOnly);
    } else if (outcome.kind === 'not-found') {
      sendNotFound(res);
    } else if (outcome.kind === 'timeout') {
      sendJson(res, 504, {
        error: 'ASSET_UPSTREAM_TIMEOUT',
        message: 'Timed out loading asset from upstream.',
      });
    } else if (outcome.kind === 'oversized') {
      sendJson(res, 502, {
        error: 'ASSET_TOO_LARGE',
        message: 'Upstream asset exceeded maximum allowed size.',
      });
    } else {
      sendJson(res, 502, {
        error: 'ASSET_UPSTREAM_ERROR',
        message: 'Failed to load asset from upstream.',
      });
    }

    return true;
  };
}
