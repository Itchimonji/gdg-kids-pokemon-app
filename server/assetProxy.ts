import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractTraceFields, log } from './logger.js';

export interface AssetProxyOptions {
  maxEntries?: number;
  maxBytes?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  project?: string;
}

interface CacheEntry {
  body: Buffer;
  contentType: string;
}

interface ResolvedAsset {
  upstreamUrl: string;
  contentType: string;
  cacheKey: string;
}

const DEFAULT_MAX_ENTRIES = 256;
const DEFAULT_MAX_BYTES = 32 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_SINGLE_ENTRY_BYTES = 2 * 1024 * 1024;

const SPRITE_VARIANTS: Record<string, (id: string) => string> = {
  artwork: (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
  'artwork-shiny': (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`,
  sprite: (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
  'sprite-shiny': (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`,
};

const CRY_TRACKS = new Set(['latest', 'legacy']);

function resolveAsset(urlPath: string): ResolvedAsset | null {
  const spriteMatch = urlPath.match(/^\/api\/assets\/sprite\/([a-z-]+)\/(\d{1,5})\.png$/);
  if (spriteMatch) {
    const [, variant, id] = spriteMatch;
    const builder = SPRITE_VARIANTS[variant];
    if (!builder) return null;
    return {
      upstreamUrl: builder(id),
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
      contentType: 'audio/ogg',
      cacheKey: `cry:${track}:${id}`,
    };
  }

  return null;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function sendAsset(
  res: ServerResponse,
  entry: CacheEntry,
  headOnly: boolean,
): void {
  res.statusCode = 200;
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Length', String(entry.body.byteLength));
  if (headOnly) {
    res.end();
    return;
  }
  res.end(entry.body);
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

export function createAssetProxyHandler(
  options: AssetProxyOptions = {},
): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;
  const project = options.project;

  const cache = new Map<string, CacheEntry>();
  let totalBytes = 0;

  const getCached = (key: string): CacheEntry | undefined => {
    const existing = cache.get(key);
    if (!existing) return undefined;
    // Refresh LRU order.
    cache.delete(key);
    cache.set(key, existing);
    return existing;
  };

  const setCached = (key: string, entry: CacheEntry): void => {
    if (entry.body.byteLength > MAX_SINGLE_ENTRY_BYTES || entry.body.byteLength > maxBytes) {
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

  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (!urlPath.startsWith('/api/assets/')) {
      return false;
    }

    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.end('Method Not Allowed');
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
      sendAsset(res, cached, headOnly);
      return true;
    }

    try {
      const upstream = await fetchFn(resolved.upstreamUrl, {
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (upstream.status === 404) {
        res.statusCode = 404;
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.end('Not Found');
        return true;
      }

      if (!upstream.ok) {
        log('WARNING', 'Upstream asset fetch failed', {
          route: urlPath,
          upstreamStatus: upstream.status,
          ...extractTraceFields(req, project),
        });
        sendJson(res, 502, {
          error: 'ASSET_UPSTREAM_ERROR',
          message: 'Failed to load asset from upstream.',
        });
        return true;
      }

      const body = Buffer.from(await upstream.arrayBuffer());
      const entry: CacheEntry = {
        body,
        contentType: resolved.contentType,
      };
      setCached(resolved.cacheKey, entry);
      sendAsset(res, entry, headOnly);
    } catch (err) {
      const timedOut = isTimeoutError(err);
      log('WARNING', timedOut ? 'Upstream asset fetch timed out' : 'Upstream asset fetch error', {
        route: urlPath,
        error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
        ...extractTraceFields(req, project),
      });
      sendJson(res, timedOut ? 504 : 502, {
        error: timedOut ? 'ASSET_UPSTREAM_TIMEOUT' : 'ASSET_UPSTREAM_ERROR',
        message: timedOut
          ? 'Timed out loading asset from upstream.'
          : 'Failed to load asset from upstream.',
      });
    }

    return true;
  };
}
