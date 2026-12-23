import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import type { GoogleGenAI } from '@google/genai';
import { createAssetProxyHandler } from '../assetProxy.js';
import { createGeminiApiHandler } from '../geminiHandler.js';
import { extractTraceFields } from '../logger.js';
import { createProdServer } from '../prod.js';
import { createMemoryRedisBackend, resolveRedisConfigFromEnv } from '../redisClient.js';
import { createRedisFeatureHandler } from '../redisFeatureHandler.js';

interface HttpResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

function sendRequest(
  server: http.Server,
  opts: {
    method?: string;
    path: string;
    headers?: Record<string, string>;
    body?: string;
  },
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      reject(new Error('Server is not listening on a TCP port'));
      return;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        method: opts.method ?? 'GET',
        path: opts.path,
        headers: opts.headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );

    req.on('error', reject);
    if (opts.body !== undefined) {
      req.write(opts.body);
    }
    req.end();
  });
}

async function withServer(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>,
  fn: (server: http.Server) => Promise<void>,
): Promise<void> {
  const server = http.createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await fn(server);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

describe('extractTraceFields', () => {
  it('formats Cloud Logging trace and spanId when project is set', () => {
    const req = {
      headers: {
        'x-cloud-trace-context': '105445aa7843bc8bf206b12000100000/12345;o=1',
      },
    } as unknown as http.IncomingMessage;

    assert.deepEqual(extractTraceFields(req, 'my-gcp-project'), {
      'logging.googleapis.com/trace':
        'projects/my-gcp-project/traces/105445aa7843bc8bf206b12000100000',
      'logging.googleapis.com/spanId': '12345',
    });
  });

  it('returns plain traceId when project is absent', () => {
    const prevProject = process.env.GOOGLE_CLOUD_PROJECT;
    const prevGcloud = process.env.GCLOUD_PROJECT;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GCLOUD_PROJECT;
    try {
      const req = {
        headers: { 'x-cloud-trace-context': 'abcdef0123456789/99;o=0' },
      } as unknown as http.IncomingMessage;

      assert.deepEqual(extractTraceFields(req), {
        traceId: 'abcdef0123456789',
        spanId: '99',
      });
    } finally {
      if (prevProject !== undefined) process.env.GOOGLE_CLOUD_PROJECT = prevProject;
      if (prevGcloud !== undefined) process.env.GCLOUD_PROJECT = prevGcloud;
    }
  });

  it('returns empty object when header is missing or malformed', () => {
    assert.deepEqual(
      extractTraceFields({ headers: {} } as unknown as http.IncomingMessage, 'proj'),
      {},
    );
    assert.deepEqual(
      extractTraceFields(
        { headers: { 'x-cloud-trace-context': 'not-hex!!' } } as unknown as http.IncomingMessage,
        'proj',
      ),
      {},
    );
  });
});

describe('createGeminiApiHandler', () => {
  it('reports authMode for none, api-key, and vertexai on GET and HEAD /api/health', async () => {
    const noneApi = createGeminiApiHandler({ isProduction: true });
    await withServer(
      async (req, res) => {
        await noneApi.handle(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, { path: '/api/health' });
        assert.equal(res.status, 200);
        assert.deepEqual(JSON.parse(res.body.toString('utf8')), {
          ok: true,
          geminiConfigured: false,
          authMode: 'none',
          model: 'gemini-3.5-flash',
          redis: {
            enabled: false,
            mode: 'disabled',
            connected: false,
          },
        });

        const headRes = await sendRequest(server, { method: 'HEAD', path: '/api/health' });
        assert.equal(headRes.status, 200);
        assert.equal(headRes.body.byteLength, 0);
      },
    );

    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify({ found: false }) }),
      },
    } as unknown as Pick<GoogleGenAI, 'models'>;

    const keyApi = createGeminiApiHandler({ clientOverride: mockClient, apiKey: 'test' });
    assert.equal(keyApi.authMode, 'api-key');

    const vertexApi = createGeminiApiHandler({
      clientOverride: mockClient,
      vertexai: true,
      project: 'demo-proj',
    });
    assert.equal(vertexApi.authMode, 'vertexai');
  });

  it('sanitizes unconfigured 503 messages in production and keeps .env hint in dev', async () => {
    const prodApi = createGeminiApiHandler({ isProduction: true });
    await withServer(
      async (req, res) => {
        await prodApi.handle(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        assert.equal(res.status, 503);
        const body = JSON.parse(res.body.toString('utf8')) as { error: string; message: string };
        assert.equal(body.error, 'GEMINI_API_KEY_MISSING');
        assert.equal(body.message.includes('.env'), false);
      },
    );

    const devApi = createGeminiApiHandler({ isProduction: false });
    await withServer(
      async (req, res) => {
        await devApi.handle(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        assert.equal(res.status, 503);
        const body = JSON.parse(res.body.toString('utf8')) as { error: string; message: string };
        assert.equal(body.error, 'GEMINI_API_KEY_MISSING');
        assert.equal(body.message.includes('.env'), true);
      },
    );
  });

  it('validates payload size, JSON syntax, and missing imageBase64', async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify({ found: false }) }),
      },
    } as unknown as Pick<GoogleGenAI, 'models'>;

    const api = createGeminiApiHandler({
      clientOverride: mockClient,
      maxBodyBytes: 64,
      isProduction: true,
    });

    await withServer(
      async (req, res) => {
        await api.handle(req, res);
      },
      async (server) => {
        const oversized = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: 'a'.repeat(120) }),
        });
        assert.equal(oversized.status, 413);
        assert.equal(JSON.parse(oversized.body.toString('utf8')).error, 'PAYLOAD_TOO_LARGE');

        const badJson = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: '{invalid',
        });
        assert.equal(badJson.status, 400);
        assert.equal(JSON.parse(badJson.body.toString('utf8')).error, 'INVALID_JSON');

        const missingImg = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(missingImg.status, 400);
        assert.equal(JSON.parse(missingImg.body.toString('utf8')).error, 'IMAGE_REQUIRED');
      },
    );
  });

  it('matches official Pokemon from catalog and maps error codes including timeout', async () => {
    const okClient = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            found: true,
            pokemonId: 25,
            nameEn: 'Pikachu',
            nameDe: 'Pikachu',
            confidence: 'high',
            funFactEn: 'Likes berries.',
            funFactDe: 'Mag Beeren.',
          }),
        }),
      },
    } as unknown as Pick<GoogleGenAI, 'models'>;

    const okApi = createGeminiApiHandler({ clientOverride: okClient, isProduction: true });
    await withServer(
      async (req, res) => {
        await okApi.handle(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: 'YWJj', mimeType: 'image/jpeg' }),
        });
        assert.equal(res.status, 200);
        const body = JSON.parse(res.body.toString('utf8')) as {
          found: boolean;
          pokemon: { id: number; nameEn: string };
        };
        assert.equal(body.found, true);
        assert.equal(body.pokemon.id, 25);
        assert.equal(body.pokemon.nameEn, 'Pikachu');
      },
    );

    const cases: Array<{ err: unknown; expectedStatus: number; expectedCode: string }> = [
      {
        err: Object.assign(new Error('prepayment credits depleted'), { status: 402 }),
        expectedStatus: 402,
        expectedCode: 'GEMINI_BILLING_DEPLETED',
      },
      {
        err: Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }),
        expectedStatus: 429,
        expectedCode: 'GEMINI_QUOTA_EXCEEDED',
      },
      {
        err: Object.assign(new Error('API_KEY_INVALID'), { status: 401 }),
        expectedStatus: 401,
        expectedCode: 'GEMINI_INVALID_KEY',
      },
      {
        err: Object.assign(new Error('model is not found'), { status: 404 }),
        expectedStatus: 404,
        expectedCode: 'GEMINI_MODEL_NOT_FOUND',
      },
      {
        err: Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }),
        expectedStatus: 504,
        expectedCode: 'GEMINI_TIMEOUT',
      },
    ];

    for (const tc of cases) {
      const failingClient = {
        models: {
          generateContent: async () => {
            throw tc.err;
          },
        },
      } as unknown as Pick<GoogleGenAI, 'models'>;

      const api = createGeminiApiHandler({ clientOverride: failingClient, isProduction: true });
      await withServer(
        async (req, res) => {
          await api.handle(req, res);
        },
        async (server) => {
          const res = await sendRequest(server, {
            method: 'POST',
            path: '/api/identify-pokemon',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: 'YWJj' }),
          });
          assert.equal(res.status, tc.expectedStatus);
          const body = JSON.parse(res.body.toString('utf8')) as { error: string; message: string };
          assert.equal(body.error, tc.expectedCode);
          assert.equal(body.message.includes('.env'), false);
        },
      );
    }
  });
});

describe('createAssetProxyHandler', () => {
  it('proxies allowlisted sprites and cries and serves repeat hits from LRU cache', async () => {
    const requestedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.endsWith('.png')) {
        return new Response(Buffer.from('fake-png-bytes'), { status: 200 });
      }
      if (url.endsWith('.ogg')) {
        return new Response(Buffer.from('fake-ogg-bytes'), { status: 200 });
      }
      return new Response('missing', { status: 404 });
    };

    const proxy = createAssetProxyHandler({ fetchImpl: mockFetch });
    await withServer(
      async (req, res) => {
        const handled = await proxy(req, res);
        if (!handled) {
          res.statusCode = 404;
          res.end();
        }
      },
      async (server) => {
        const sprite1 = await sendRequest(server, { path: '/api/assets/sprite/artwork/25.png' });
        assert.equal(sprite1.status, 200);
        assert.equal(sprite1.headers['content-type'], 'image/png');
        assert.equal(sprite1.headers['cache-control'], 'public, max-age=86400');
        assert.equal(sprite1.body.toString('utf8'), 'fake-png-bytes');

        const sprite2 = await sendRequest(server, { path: '/api/assets/sprite/artwork/25.png' });
        assert.equal(sprite2.status, 200);
        assert.equal(requestedUrls.length, 1);
        assert.equal(
          requestedUrls[0],
          'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png',
        );

        const cry = await sendRequest(server, { path: '/api/assets/cry/latest/25.ogg' });
        assert.equal(cry.status, 200);
        assert.equal(cry.headers['content-type'], 'audio/ogg');
        assert.equal(
          requestedUrls[1],
          'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/25.ogg',
        );
      },
    );
  });

  it('rejects invalid paths without calling upstream and maps 404/timeout properly', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async (input) => {
      calls += 1;
      const url = String(input);
      if (url.endsWith('/9999.png')) {
        return new Response('not found', { status: 404 });
      }
      throw Object.assign(new Error('timeout'), { name: 'AbortError' });
    };

    const proxy = createAssetProxyHandler({ fetchImpl: mockFetch });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const badVariant = await sendRequest(server, { path: '/api/assets/sprite/evil/25.png' });
        assert.equal(badVariant.status, 400);

        const nonNumeric = await sendRequest(server, { path: '/api/assets/sprite/artwork/abc.png' });
        assert.equal(nonNumeric.status, 400);

        const traversal = await sendRequest(server, {
          path: '/api/assets/sprite/artwork/../25.png',
        });
        assert.equal(traversal.status, 400);
        assert.equal(calls, 0);

        const notFound = await sendRequest(server, { path: '/api/assets/sprite/artwork/9999.png' });
        assert.equal(notFound.status, 404);

        const timeout = await sendRequest(server, { path: '/api/assets/sprite/artwork/1.png' });
        assert.equal(timeout.status, 504);
      },
    );
  });

  it('deduplicates concurrent in-flight requests for the same asset', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 40));
      return new Response(Buffer.from('shared-png-bytes'), { status: 200 });
    };

    const proxy = createAssetProxyHandler({ fetchImpl: mockFetch });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const results = await Promise.all(
          Array.from({ length: 8 }, () =>
            sendRequest(server, { path: '/api/assets/sprite/artwork/1.png' }),
          ),
        );
        assert.equal(calls, 1);
        for (const res of results) {
          assert.equal(res.status, 200);
          assert.equal(res.body.toString('utf8'), 'shared-png-bytes');
        }
      },
    );
  });

  it('limits concurrent upstream fetches to maxConcurrentFetches', async () => {
    let inFlightCount = 0;
    let maxObserved = 0;
    const mockFetch: typeof fetch = async () => {
      inFlightCount += 1;
      maxObserved = Math.max(maxObserved, inFlightCount);
      await new Promise((resolve) => setTimeout(resolve, 35));
      inFlightCount -= 1;
      return new Response(Buffer.from('ok'), { status: 200 });
    };

    const proxy = createAssetProxyHandler({
      fetchImpl: mockFetch,
      maxConcurrentFetches: 3,
    });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const results = await Promise.all(
          Array.from({ length: 12 }, (_, idx) =>
            sendRequest(server, { path: `/api/assets/sprite/artwork/${idx + 1}.png` }),
          ),
        );
        assert.ok(maxObserved <= 3, `Expected max concurrency <= 3, got ${maxObserved}`);
        assert.ok(results.every((r) => r.status === 200));
      },
    );
  });

  it('caches 404 responses negatively without re-hitting upstream', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      return new Response('missing', { status: 404 });
    };

    const proxy = createAssetProxyHandler({
      fetchImpl: mockFetch,
      negativeCacheTtlMs: 60_000,
    });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const first = await sendRequest(server, { path: '/api/assets/sprite/artwork-shiny/1025.png' });
        const second = await sendRequest(server, { path: '/api/assets/sprite/artwork-shiny/1025.png' });
        assert.equal(first.status, 404);
        assert.equal(second.status, 404);
        assert.equal(calls, 1);
      },
    );
  });

  it('falls back to jsDelivr mirror when primary returns 503', async () => {
    const requestedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.startsWith('https://raw.githubusercontent.com/')) {
        return new Response('unavailable', { status: 503 });
      }
      return new Response(Buffer.from('mirror-png-bytes'), { status: 200 });
    };

    const proxy = createAssetProxyHandler({ fetchImpl: mockFetch });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, { path: '/api/assets/sprite/artwork/25.png' });
        assert.equal(res.status, 200);
        assert.equal(res.body.toString('utf8'), 'mirror-png-bytes');
        assert.equal(requestedUrls.length, 2);
        assert.ok(requestedUrls[1].startsWith('https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/'));
      },
    );
  });

  it('rejects oversized upstream assets with 502', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(Buffer.alloc(200, 1), {
        status: 200,
        headers: { 'content-length': '200' },
      });

    const proxy = createAssetProxyHandler({
      fetchImpl: mockFetch,
      maxSingleEntryBytes: 64,
    });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const res = await sendRequest(server, { path: '/api/assets/sprite/artwork/6.png' });
        assert.equal(res.status, 502);
        assert.equal(JSON.parse(res.body.toString('utf8')).error, 'ASSET_TOO_LARGE');
      },
    );
  });

  it('serves ETag and responds 304 Not Modified on matching If-None-Match', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      return new Response(Buffer.from('etag-png-bytes'), { status: 200 });
    };

    const proxy = createAssetProxyHandler({ fetchImpl: mockFetch });
    await withServer(
      async (req, res) => {
        await proxy(req, res);
      },
      async (server) => {
        const first = await sendRequest(server, { path: '/api/assets/sprite/artwork/7.png' });
        assert.equal(first.status, 200);
        const etag = String(first.headers.etag ?? '');
        assert.ok(etag.length > 0, 'Expected ETag header on 200 response');

        const second = await sendRequest(server, {
          path: '/api/assets/sprite/artwork/7.png',
          headers: { 'If-None-Match': etag },
        });
        assert.equal(second.status, 304);
        assert.equal(second.headers.etag, etag);
        assert.equal(second.body.byteLength, 0);
        assert.equal(calls, 1);
      },
    );
  });
});

describe('createProdServer', () => {
  it('serves pre-compressed static files with self-only CSP, caching, traversal protection, and SPA fallback', async () => {
    const tempDist = await mkdtemp(path.join(tmpdir(), 'pokebuddy-dist-'));
    try {
      await mkdir(path.join(tempDist, 'assets'), { recursive: true });
      const htmlContent = `<!doctype html><html><body>${'Hello PokeBuddy! '.repeat(40)}</body></html>`;
      const jsContent = `console.log("${'pikachu-'.repeat(80)}");`;
      await writeFile(path.join(tempDist, 'index.html'), htmlContent, 'utf8');
      await writeFile(path.join(tempDist, 'assets', 'app.js'), jsContent, 'utf8');

      const { server, catalogCount, staticFileCount } = await createProdServer({
        distDir: tempDist,
        geminiOptions: { isProduction: true },
      });
      assert.equal(catalogCount, 1025);
      assert.equal(staticFileCount, 2);

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
        const indexRes = await sendRequest(server, { path: '/' });
        assert.equal(indexRes.status, 200);
        assert.equal(indexRes.headers['cache-control'], 'no-cache');
        assert.equal(indexRes.headers['x-content-type-options'], 'nosniff');
        assert.equal(
          indexRes.headers['permissions-policy'],
          'camera=(self), microphone=(self), geolocation=()',
        );
        const csp = String(indexRes.headers['content-security-policy']);
        assert.equal(csp.includes('raw.githubusercontent.com'), false);
        assert.equal(csp.includes('fonts.googleapis.com'), false);
        assert.equal(csp.includes("connect-src 'self'"), true);
        assert.equal(indexRes.body.toString('utf8'), htmlContent);

        const brRes = await sendRequest(server, {
          path: '/assets/app.js',
          headers: { 'Accept-Encoding': 'br, gzip' },
        });
        assert.equal(brRes.status, 200);
        assert.equal(brRes.headers['cache-control'], 'public, max-age=31536000, immutable');
        assert.equal(brRes.headers['content-encoding'], 'br');
        assert.equal(brRes.headers['vary'], 'Accept-Encoding');
        assert.equal(brotliDecompressSync(brRes.body).toString('utf8'), jsContent);

        const gzRes = await sendRequest(server, {
          path: '/assets/app.js',
          headers: { 'Accept-Encoding': 'gzip' },
        });
        assert.equal(gzRes.status, 200);
        assert.equal(gzRes.headers['content-encoding'], 'gzip');
        assert.equal(gzRes.headers['vary'], 'Accept-Encoding');
        assert.equal(gunzipSync(gzRes.body).toString('utf8'), jsContent);

        const traversal = await sendRequest(server, { path: '/%2e%2e/package.json' });
        assert.equal(traversal.status, 403);

        const spa = await sendRequest(server, { path: '/pokedex/pikachu' });
        assert.equal(spa.status, 200);
        assert.equal(spa.body.toString('utf8'), htmlContent);

        const unknownApi = await sendRequest(server, { path: '/api/unknown' });
        assert.equal(unknownApi.status, 404);
        assert.equal(JSON.parse(unknownApi.body.toString('utf8')).error, 'NOT_FOUND');
      } finally {
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve())),
        );
      }
    } finally {
      await rm(tempDist, { recursive: true, force: true });
    }
  });
});

describe('Redis integration', () => {
  it('parses standalone, sentinel, and disabled env configs', () => {
    const disabled = resolveRedisConfigFromEnv({});
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.mode, 'standalone');
    assert.equal(disabled.db, 0);

    const sentinel = resolveRedisConfigFromEnv({
      REDIS_ENABLED: 'true',
      REDIS_MODE: 'sentinel',
      REDIS_SENTINELS: '10.8.192.13:26379,10.8.192.14:26380',
      REDIS_MASTER_NAME: 'mymaster',
      REDIS_PASSWORD: 'secret',
      REDIS_DB: '2',
    });
    assert.equal(sentinel.enabled, true);
    assert.equal(sentinel.mode, 'sentinel');
    assert.deepEqual(sentinel.sentinels, [
      { host: '10.8.192.13', port: 26379 },
      { host: '10.8.192.14', port: 26380 },
    ]);
    assert.equal(sentinel.masterName, 'mymaster');
    assert.equal(sentinel.password, 'secret');
    assert.equal(sentinel.db, 2);

    const standalone = resolveRedisConfigFromEnv({
      REDIS_ENABLED: '1',
      REDIS_MODE: 'standalone',
      REDIS_URL: 'redis://10.8.192.13:6379',
      REDIS_PASSWORD: '',
      REDIS_DB: '0',
    });
    assert.equal(standalone.enabled, true);
    assert.equal(standalone.mode, 'standalone');
    assert.equal(standalone.url, 'redis://10.8.192.13:6379');
    assert.equal(standalone.password, undefined);

    const commented = resolveRedisConfigFromEnv({
      REDIS_ENABLED: 'true',
      REDIS_MODE: 'standalone # sentinel',
      REDIS_URL: 'redis://10.8.192.13:6379 #for standalone only',
      REDIS_PASSWORD: 'pw#with#hash',
      REDIS_DB: '0',
    });
    assert.equal(commented.enabled, true);
    assert.equal(commented.mode, 'standalone');
    assert.equal(commented.url, 'redis://10.8.192.13:6379');
    assert.equal(commented.password, 'pw#with#hash');
  });

  it('serves assets and negative 404s from shared Redis L2 cache across handler restarts', async () => {
    const redis = createMemoryRedisBackend(true);
    let upstreamCalls = 0;
    const fakePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
    const fetchImpl: typeof fetch = async (input) => {
      upstreamCalls += 1;
      const url = String(input);
      if (url.endsWith('/9999.png')) {
        return new Response('missing', { status: 404 });
      }
      return new Response(fakePng, { status: 200 });
    };

    const handlerA = createAssetProxyHandler({ fetchImpl, redis });
    await withServer(
      async (req, res) => {
        await handlerA(req, res);
      },
      async (server) => {
        const res1 = await sendRequest(server, { path: '/api/assets/sprite/artwork/25.png' });
        assert.equal(res1.status, 200);
        assert.equal(res1.headers['x-cache'], 'MISS');
        assert.deepEqual(res1.body, fakePng);

        const miss1 = await sendRequest(server, { path: '/api/assets/sprite/artwork/9999.png' });
        assert.equal(miss1.status, 404);
      },
    );
    assert.equal(upstreamCalls, 2);

    // Wait one tick for fire-and-forget Redis write-through
    await new Promise((r) => setTimeout(r, 20));

    // Fresh handler with empty L1 RAM should hit Redis L2 without calling upstream
    const handlerB = createAssetProxyHandler({ fetchImpl, redis });
    await withServer(
      async (req, res) => {
        await handlerB(req, res);
      },
      async (server) => {
        const res2 = await sendRequest(server, { path: '/api/assets/sprite/artwork/25.png' });
        assert.equal(res2.status, 200);
        assert.equal(res2.headers['x-cache'], 'HIT-REDIS');
        assert.deepEqual(res2.body, fakePng);

        const miss2 = await sendRequest(server, { path: '/api/assets/sprite/artwork/9999.png' });
        assert.equal(miss2.status, 404);
        assert.equal(miss2.headers['x-cache'], 'HIT-REDIS-404');
      },
    );
    assert.equal(upstreamCalls, 2);
  });

  it('caches repeat Gemini scans, enforces per-IP rate limits, and reports Redis in /api/health', async () => {
    const redis = createMemoryRedisBackend(true);
    let geminiCalls = 0;
    const mockClient: Pick<GoogleGenAI, 'models'> = {
      models: {
        generateContent: async () => {
          geminiCalls += 1;
          return {
            text: JSON.stringify({
              found: true,
              pokemonId: 25,
              nameEn: 'Pikachu',
              nameDe: 'Pikachu',
              confidence: 'high',
              funFactEn: 'Pika!',
              funFactDe: 'Pika!',
            }),
          } as Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;
        },
      } as unknown as GoogleGenAI['models'],
    };

    const handler = createGeminiApiHandler({
      clientOverride: mockClient,
      redis,
      rateLimitPerMinute: 1,
      scanCacheTtlSec: 3600,
    });

    await withServer(
      async (req, res) => {
        await handler.handle(req, res);
      },
      async (server) => {
        const health = await sendRequest(server, { path: '/api/health' });
        assert.equal(health.status, 200);
        const healthJson = JSON.parse(health.body.toString('utf8'));
        assert.equal(healthJson.redis.enabled, true);
        assert.equal(healthJson.redis.connected, true);

        const scan1 = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
          body: JSON.stringify({ imageBase64: 'AAAABBBB', mimeType: 'image/jpeg' }),
        });
        assert.equal(scan1.status, 200);
        assert.equal(scan1.headers['x-scan-cache'], 'MISS');
        assert.equal(geminiCalls, 1);

        await new Promise((r) => setTimeout(r, 10));

        // Same image hits Redis SHA-256 cache without calling Gemini or burning quota
        const scanCached = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
          body: JSON.stringify({ imageBase64: 'AAAABBBB', mimeType: 'image/jpeg' }),
        });
        assert.equal(scanCached.status, 200);
        assert.equal(scanCached.headers['x-scan-cache'], 'HIT');
        assert.equal(geminiCalls, 1);

        // Different image from same IP exceeds rateLimitPerMinute=1
        const scanLimited = await sendRequest(server, {
          method: 'POST',
          path: '/api/identify-pokemon',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
          body: JSON.stringify({ imageBase64: 'CCCCDDDD', mimeType: 'image/jpeg' }),
        });
        assert.equal(scanLimited.status, 429);
        assert.equal(JSON.parse(scanLimited.body.toString('utf8')).error, 'RATE_LIMITED');
        assert.equal(geminiCalls, 1);
      },
    );
  });

  it('handles sync, leaderboards, and admin-protected seasonal flags', async () => {
    const redis = createMemoryRedisBackend(true);
    const features = createRedisFeatureHandler({ redis, adminToken: 'topsecret' });

    await withServer(
      async (req, res) => {
        const handled = await features.handle(req, res);
        if (!handled) {
          res.statusCode = 404;
          res.end();
        }
      },
      async (server) => {
        // Sync create -> read -> update
        const created = await sendRequest(server, {
          method: 'POST',
          path: '/api/sync',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: { activePokemonId: 25, discoveredIds: [25] } }),
        });
        assert.equal(created.status, 201);
        const { code } = JSON.parse(created.body.toString('utf8')) as { code: string };
        assert.match(code, /^[A-Z]+-\d{4}$/);

        const loaded = await sendRequest(server, { path: `/api/sync/${code}` });
        assert.equal(loaded.status, 200);
        assert.equal(JSON.parse(loaded.body.toString('utf8')).data.activePokemonId, 25);

        const updated = await sendRequest(server, {
          method: 'PUT',
          path: `/api/sync/${code}`,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: { activePokemonId: 133, discoveredIds: [25, 133] } }),
        });
        assert.equal(updated.status, 200);

        const loaded2 = await sendRequest(server, { path: `/api/sync/${code}` });
        assert.equal(JSON.parse(loaded2.body.toString('utf8')).data.activePokemonId, 133);

        // Leaderboards
        await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'kid-1',
            nickname: 'Mila',
            avatarPokemonId: 25,
            category: 'quizStreak',
            score: 7,
          }),
        });
        await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'kid-1',
            nickname: 'Mila',
            avatarPokemonId: 25,
            category: 'labyrinthSteps',
            score: 24,
            level: 2,
          }),
        });
        await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'kid-2',
            nickname: 'Leo',
            avatarPokemonId: 4,
            category: 'labyrinthSteps',
            score: 18,
            level: 2,
          }),
        });

        const lb = await sendRequest(server, { path: '/api/leaderboard?level=2' });
        assert.equal(lb.status, 200);
        const lbJson = JSON.parse(lb.body.toString('utf8'));
        assert.equal(lbJson.enabled, true);
        assert.equal(lbJson.quizStreak[0].nickname, 'Mila');
        assert.equal(lbJson.quizStreak[0].score, 7);
        assert.equal(lbJson.labyrinthSteps[0].nickname, 'Leo');
        assert.equal(lbJson.labyrinthSteps[0].score, 18);

        // Instant profile rename updates leaderboard without a score
        const rename = await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'kid-1',
            nickname: 'MilaPro',
            avatarPokemonId: 133,
            category: 'profile',
          }),
        });
        assert.equal(rename.status, 200);

        const lbRenamed = await sendRequest(server, { path: '/api/leaderboard?level=2' });
        const lbRenamedJson = JSON.parse(lbRenamed.body.toString('utf8'));
        assert.equal(lbRenamedJson.quizStreak[0].nickname, 'MilaPro');
        assert.equal(lbRenamedJson.quizStreak[0].avatarPokemonId, 133);

        // Seasonal flags with admin token enforcement
        const unauth = await sendRequest(server, {
          method: 'PUT',
          path: '/api/flags',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seasonalPhase: 'tree' }),
        });
        assert.equal(unauth.status, 401);

        const setFlag = await sendRequest(server, {
          method: 'PUT',
          path: '/api/flags',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'topsecret' },
          body: JSON.stringify({ seasonalPhase: 'tree' }),
        });
        assert.equal(setFlag.status, 200);

        const getFlag = await sendRequest(server, { path: '/api/flags' });
        assert.equal(JSON.parse(getFlag.body.toString('utf8')).seasonalPhase, 'tree');

        // Graceful degradation when Redis disconnects
        redis.setReady(false);
        const offlineSync = await sendRequest(server, { path: `/api/sync/${code}` });
        assert.equal(offlineSync.status, 503);

        const offlineLb = await sendRequest(server, { path: '/api/leaderboard?level=2' });
        assert.equal(offlineLb.status, 200);
        assert.equal(JSON.parse(offlineLb.body.toString('utf8')).enabled, false);
      },
    );
  });

  it('supports memoryFlips leaderboard and wrapped Redis gifts end-to-end', async () => {
    const redis = createMemoryRedisBackend(true);
    const features = createRedisFeatureHandler({ redis });

    await withServer(
      async (req, res) => {
        const handled = await features.handle(req, res);
        if (!handled) {
          res.statusCode = 404;
          res.end();
        }
      },
      async (server) => {
        await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'mem-1',
            nickname: 'Mila',
            avatarPokemonId: 25,
            category: 'memoryFlips',
            score: 12,
            level: 1,
          }),
        });
        await sendRequest(server, {
          method: 'POST',
          path: '/api/leaderboard',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: 'mem-2',
            nickname: 'Leo',
            avatarPokemonId: 1,
            category: 'memoryFlips',
            score: 8,
            level: 1,
          }),
        });

        const lb = await sendRequest(server, { path: '/api/leaderboard?level=1' });
        const lbJson = JSON.parse(lb.body.toString('utf8'));
        assert.equal(lbJson.memoryFlips[0].nickname, 'Leo');
        assert.equal(lbJson.memoryFlips[0].score, 8);

        const sent = await sendRequest(server, {
          method: 'POST',
          path: '/api/gifts',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toCode: 'PIKA-1234',
            fromName: 'Mila',
            kind: 'pokemon',
            pokemonId: 133,
          }),
        });
        assert.equal(sent.status, 201);
        const { giftId } = JSON.parse(sent.body.toString('utf8')) as { giftId: string };

        const inbox = await sendRequest(server, { path: '/api/gifts/PIKA-1234' });
        assert.equal(inbox.status, 200);
        assert.equal(JSON.parse(inbox.body.toString('utf8')).gifts.length, 1);

        const claimed = await sendRequest(server, {
          method: 'POST',
          path: '/api/gifts/PIKA-1234/claim',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ giftId }),
        });
        assert.equal(claimed.status, 200);
        assert.equal(JSON.parse(claimed.body.toString('utf8')).gift.pokemonId, 133);

        const inboxAfter = await sendRequest(server, { path: '/api/gifts/PIKA-1234' });
        assert.equal(JSON.parse(inboxAfter.body.toString('utf8')).gifts.length, 0);
      },
    );
  });

  it('returns cheerful fallback stories and drawing compliments when Gemini is unconfigured', async () => {
    const api = createGeminiApiHandler({ isProduction: true });
    await withServer(
      async (req, res) => {
        await api.handle(req, res);
      },
      async (server) => {
        const story = await sendRequest(server, {
          method: 'POST',
          path: '/api/story',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            buddies: [{ id: 25, nameEn: 'Pikachu', nameDe: 'Pikachu', types: ['electric'] }],
            place: 'forest',
            step: 1,
          }),
        });
        assert.equal(story.status, 200);
        const storyJson = JSON.parse(story.body.toString('utf8'));
        assert.equal(storyJson.isFallback, true);
        assert.equal(storyJson.choices.length, 2);

        const draw = await sendRequest(server, {
          method: 'POST',
          path: '/api/judge-drawing',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: 'AAAABBBB',
            mimeType: 'image/jpeg',
            targetPokemon: { id: 25, nameEn: 'Pikachu', nameDe: 'Pikachu' },
          }),
        });
        assert.equal(draw.status, 200);
        const drawJson = JSON.parse(draw.body.toString('utf8'));
        assert.equal(drawJson.stars, 5);
        assert.equal(drawJson.isFallback, true);
      },
    );
  });
});
