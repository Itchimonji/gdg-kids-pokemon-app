import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib';
import { createAssetProxyHandler, type AssetProxyOptions } from './assetProxy.js';
import {
  createGeminiApiHandler,
  resolveGeminiOptionsFromEnv,
  type GeminiApiHandler,
  type GeminiHandlerOptions,
} from './geminiHandler.js';
import { extractTraceFields, log } from './logger.js';
import {
  createRedisClient,
  resolveRedisConfigFromEnv,
  type RedisBackend,
} from './redisClient.js';
import { createRedisFeatureHandler } from './redisFeatureHandler.js';

export interface ProdServerOptions {
  distDir?: string;
  geminiOptions?: GeminiHandlerOptions;
  assetProxy?: AssetProxyOptions;
  redis?: RedisBackend;
  adminToken?: string;
}

export interface ProdServerInstance {
  server: http.Server;
  geminiApi: GeminiApiHandler;
  redis: RedisBackend;
  staticFileCount: number;
  catalogCount: number;
}

interface CachedStaticFile {
  contentType: string;
  cacheControl: string;
  raw: Buffer;
  gzip?: Buffer;
  br?: Buffer;
  compressible: boolean;
}

const DEFAULT_DIST_DIR = path.resolve(fileURLToPath(new URL('../dist', import.meta.url)));

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ogg': 'audio/ogg',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.txt']);

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
};

function applySecurityHeaders(res: ServerResponse): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function getCacheControl(urlPath: string): string {
  if (urlPath.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (path.posix.basename(urlPath) === 'index.html') {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

function hasStaticExtension(urlPath: string): boolean {
  const base = path.posix.basename(urlPath);
  return base.includes('.') && !base.endsWith('.');
}

async function loadStaticCache(dir: string): Promise<Map<string, CachedStaticFile>> {
  const cache = new Map<string, CachedStaticFile>();

  const walk = async (currentDir: string): Promise<void> => {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;

      const rel = path.relative(dir, fullPath).split(path.sep).join('/');
      const urlPath = `/${rel}`;
      const ext = path.extname(entry.name).toLowerCase();
      const raw = await readFile(fullPath);
      const compressible = COMPRESSIBLE_EXTS.has(ext) && raw.byteLength >= 256;

      let gzip: Buffer | undefined;
      let br: Buffer | undefined;
      if (compressible) {
        const gz = gzipSync(raw, { level: 6 });
        if (gz.byteLength < raw.byteLength) gzip = gz;

        const brotli = brotliCompressSync(raw, {
          params: {
            [zlibConstants.BROTLI_PARAM_QUALITY]: 6,
          },
        });
        if (brotli.byteLength < raw.byteLength) br = brotli;
      }

      cache.set(urlPath, {
        contentType: MIME_TYPES[ext] ?? 'application/octet-stream',
        cacheControl: getCacheControl(urlPath),
        raw,
        gzip,
        br,
        compressible,
      });
    }
  };

  await walk(dir);

  if (!cache.has('/index.html')) {
    throw new Error(`Missing index.html in static directory: ${dir}`);
  }

  return cache;
}

function sendStaticEntry(
  req: IncomingMessage,
  res: ServerResponse,
  entry: CachedStaticFile,
  headOnly: boolean,
): void {
  const acceptEncodingHeader = req.headers['accept-encoding'];
  const acceptEncoding = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : (acceptEncodingHeader ?? '');

  let body = entry.raw;
  let contentEncoding: 'br' | 'gzip' | undefined;

  if (entry.compressible) {
    res.setHeader('Vary', 'Accept-Encoding');
    if (entry.br && /\bbr\b/i.test(acceptEncoding)) {
      body = entry.br;
      contentEncoding = 'br';
    } else if (entry.gzip && /\bgzip\b/i.test(acceptEncoding)) {
      body = entry.gzip;
      contentEncoding = 'gzip';
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Cache-Control', entry.cacheControl);
  if (contentEncoding) {
    res.setHeader('Content-Encoding', contentEncoding);
  }
  res.setHeader('Content-Length', String(body.byteLength));

  if (headOnly) {
    res.end();
    return;
  }

  res.end(body);
}

export async function createProdServer(
  options: ProdServerOptions = {},
): Promise<ProdServerInstance> {
  const distDir = path.resolve(options.distDir ?? DEFAULT_DIST_DIR);
  const geminiOptions: GeminiHandlerOptions = {
    ...resolveGeminiOptionsFromEnv(process.env),
    ...options.geminiOptions,
    isProduction: options.geminiOptions?.isProduction ?? true,
  };
  const project = geminiOptions.project;
  const redis = options.redis ?? createRedisClient(resolveRedisConfigFromEnv(process.env), project);
  const adminToken = options.adminToken ?? (process.env.ADMIN_TOKEN || undefined);

  const geminiApi = createGeminiApiHandler({
    ...geminiOptions,
    redis,
  });
  const assetProxy = createAssetProxyHandler({
    project,
    redis,
    ...options.assetProxy,
  });
  const redisFeatures = createRedisFeatureHandler({
    redis,
    adminToken,
    project,
  });

  // Fail fast at startup if the catalog or frontend bundle is missing or corrupt.
  const [catalogCount, staticCache] = await Promise.all([
    geminiApi.preloadCatalog(),
    loadStaticCache(distDir),
  ]);

  const indexEntry = staticCache.get('/index.html')!;

  const handleRequest = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    applySecurityHeaders(res);

    const rawPath = (req.url ?? '/').split('?')[0];
    const method = req.method ?? 'GET';

    if (rawPath.startsWith('/api/assets/')) {
      await assetProxy(req, res);
      return;
    }

    if (
      rawPath === '/api/sync' ||
      rawPath.startsWith('/api/sync/') ||
      rawPath === '/api/gifts' ||
      rawPath.startsWith('/api/gifts/') ||
      rawPath === '/api/leaderboard' ||
      rawPath === '/api/flags'
    ) {
      const featureHandled = await redisFeatures.handle(req, res);
      if (featureHandled) return;
    }

    if (rawPath.startsWith('/api/')) {
      const handled = await geminiApi.handle(req, res);
      if (!handled) {
        sendJson(res, 404, {
          error: 'NOT_FOUND',
          message: 'API route not found.',
        });
      }
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.end('Method Not Allowed');
      return;
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(rawPath);
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const resolvedPath = path.resolve(distDir, relativePath);

    if (resolvedPath !== distDir && !resolvedPath.startsWith(distDir + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    const cacheKey = `/${path.relative(distDir, resolvedPath).split(path.sep).join('/')}`;
    const headOnly = method === 'HEAD';
    const entry = staticCache.get(cacheKey);

    if (entry) {
      sendStaticEntry(req, res, entry, headOnly);
      return;
    }

    if (decodedPath.startsWith('/assets/') || hasStaticExtension(decodedPath)) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    sendStaticEntry(req, res, indexEntry, headOnly);
  };

  const server = http.createServer((req, res) => {
    res.on('error', (err) => {
      log('WARNING', 'HTTP response stream error', {
        path: (req.url ?? '/').split('?')[0],
        error: err.message,
        ...extractTraceFields(req, project),
      });
    });

    handleRequest(req, res).catch((err: unknown) => {
      log('ERROR', 'Unhandled HTTP server error', {
        path: (req.url ?? '/').split('?')[0],
        error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
        ...extractTraceFields(req, project),
      });
      if (!res.destroyed && !res.writableEnded) {
        if (!res.headersSent) {
          sendJson(res, 500, {
            error: 'INTERNAL_ERROR',
            message: 'Internal server error.',
          });
        } else {
          res.end();
        }
      }
    });
  });

  // Keep timeouts aligned with Cloud Run's load balancer and request lifecycle.
  server.requestTimeout = 60_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 65_000;

  return {
    server,
    geminiApi,
    redis,
    staticFileCount: staticCache.size,
    catalogCount,
  };
}

async function startFromCli(): Promise<void> {
  const { server, geminiApi, redis, staticFileCount, catalogCount } = await createProdServer();

  const port = Number(process.env.PORT) || 8080;
  const host = process.env.HOST || '0.0.0.0';

  server.listen(port, host, () => {
    log('INFO', 'PokeBuddy server listening', {
      host,
      port,
      authMode: geminiApi.authMode,
      model: geminiApi.model,
      geminiConfigured: geminiApi.configured,
      redisEnabled: redis.enabled,
      redisMode: redis.mode,
      redisConnected: redis.isReady(),
      staticFileCount,
      catalogCount,
    });
  });

  let shuttingDown = false;

  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;

    log('INFO', 'Shutting down gracefully', { signal });

    const forceExitTimer = setTimeout(() => {
      log('WARNING', 'Force exiting after shutdown timeout', { signal });
      process.exit(1);
    }, 9_000);
    forceExitTimer.unref();

    server.close((err) => {
      void redis.close().finally(() => {
        clearTimeout(forceExitTimer);
        if (err) {
          log('ERROR', 'Error while closing HTTP server', { error: err.message });
          process.exit(1);
        }
        log('INFO', 'HTTP server closed cleanly', { signal });
        process.exit(0);
      });
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    log('ERROR', 'Unhandled promise rejection', {
      error: reason instanceof Error ? reason.message : String(reason),
    });
  });
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  startFromCli().catch((err: unknown) => {
    log('ERROR', 'Failed to start PokeBuddy server', {
      error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
    });
    process.exit(1);
  });
}
