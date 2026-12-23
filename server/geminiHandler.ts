import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { extractTraceFields, log } from './logger.js';
import type { RedisBackend } from './redisClient.js';

export type GeminiAuthMode = 'vertexai' | 'api-key' | 'none';

interface PokemonFormRecord {
  formId: number;
  slug: string;
  nameEn: string;
  nameDe: string;
  tag: 'alola' | 'galar' | 'hisui' | 'paldea' | 'mega' | 'form';
  types: string[];
}

interface PokemonRecord {
  id: number;
  nameEn: string;
  nameDe: string;
  types: string[];
  generation: number;
  forms?: PokemonFormRecord[];
}

export interface GeminiHandlerOptions {
  apiKey?: string;
  model?: string;
  vertexai?: boolean;
  project?: string;
  location?: string;
  maxBodyBytes?: number;
  timeoutMs?: number;
  isProduction?: boolean;
  clientOverride?: Pick<GoogleGenAI, 'models'>;
  redis?: RedisBackend;
  rateLimitPerMinute?: number;
  scanCacheTtlSec?: number;
}

export interface GeminiApiHandler {
  handle: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
  preloadCatalog: () => Promise<number>;
  authMode: GeminiAuthMode;
  model: string;
  configured: boolean;
}

const DEFAULT_MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB limit (client resizes images to 768px JPEG)
const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_LOCATION = 'europe-west3';
const DEFAULT_MODEL = 'gemini-3.5-flash';
const DEFAULT_RATE_LIMIT_PER_MIN = 20;
const DEFAULT_SCAN_CACHE_TTL_SEC = 3600;

let cachedPokemon: PokemonRecord[] | null = null;

export function resolveGeminiOptionsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GeminiHandlerOptions {
  const vertexai =
    env.GOOGLE_GENAI_USE_VERTEXAI === 'true' || env.GOOGLE_GENAI_USE_VERTEXAI === '1';
  const parsedMaxBody = Number(env.MAX_IMAGE_BODY_BYTES);
  const maxBodyBytes =
    Number.isFinite(parsedMaxBody) && parsedMaxBody > 0
      ? Math.floor(parsedMaxBody)
      : DEFAULT_MAX_BODY_BYTES;
  const parsedTimeout = Number(env.GEMINI_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout > 0
      ? Math.floor(parsedTimeout)
      : DEFAULT_TIMEOUT_MS;
  const parsedRateLimit = Number(env.GEMINI_RATE_LIMIT_PER_MIN);
  const rateLimitPerMinute =
    Number.isFinite(parsedRateLimit) && parsedRateLimit >= 0
      ? Math.floor(parsedRateLimit)
      : DEFAULT_RATE_LIMIT_PER_MIN;
  const parsedScanCacheTtl = Number(env.GEMINI_SCAN_CACHE_TTL_SEC);
  const scanCacheTtlSec =
    Number.isFinite(parsedScanCacheTtl) && parsedScanCacheTtl >= 0
      ? Math.floor(parsedScanCacheTtl)
      : DEFAULT_SCAN_CACHE_TTL_SEC;

  return {
    vertexai,
    project: env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT || '',
    location: env.GOOGLE_CLOUD_LOCATION || DEFAULT_LOCATION,
    apiKey: env.GEMINI_API_KEY || '',
    model: env.GEMINI_MODEL || DEFAULT_MODEL,
    maxBodyBytes,
    timeoutMs,
    rateLimitPerMinute,
    scanCacheTtlSec,
    isProduction: env.NODE_ENV === 'production',
  };
}

async function loadPokemonCatalog(): Promise<PokemonRecord[]> {
  if (cachedPokemon) return cachedPokemon;
  const primaryPath = fileURLToPath(new URL('../src/data/pokemon.json', import.meta.url));
  let raw: string;
  try {
    raw = await readFile(primaryPath, 'utf8');
  } catch {
    const fallbackPath = path.resolve(process.cwd(), 'src/data/pokemon.json');
    raw = await readFile(fallbackPath, 'utf8');
  }
  cachedPokemon = JSON.parse(raw) as PokemonRecord[];
  return cachedPokemon;
}

export async function preloadPokemonCatalog(): Promise<number> {
  const catalog = await loadPokemonCatalog();
  return catalog.length;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown, headOnly = false): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (headOnly) {
    res.end();
    return;
  }
  res.end(JSON.stringify(body));
}

function readJsonBody(req: IncomingMessage, maxBodyBytes: number): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBodyBytes) {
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

function stripDataUrlPrefix(
  input: string,
  fallbackMime: string,
): { base64: string; mimeType: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return { mimeType: match[1], base64: match[2].trim() };
  }
  return { mimeType: fallbackMime, base64: input.trim() };
}

function findOfficialPokemon(
  catalog: PokemonRecord[],
  pokemonId: number | null | undefined,
  nameEn: string | null | undefined,
  nameDe: string | null | undefined,
): PokemonRecord | null {
  if (typeof pokemonId === 'number' && pokemonId >= 1 && pokemonId <= catalog.length) {
    const byId = catalog.find((p) => p.id === pokemonId);
    if (byId) return byId;
  }

  const normalizedEn = (nameEn ?? '').trim().toLowerCase();
  if (normalizedEn) {
    const byEn = catalog.find((p) => p.nameEn.toLowerCase() === normalizedEn);
    if (byEn) return byEn;
  }

  const normalizedDe = (nameDe ?? '').trim().toLowerCase();
  if (normalizedDe) {
    const byDe = catalog.find((p) => p.nameDe.toLowerCase() === normalizedDe);
    if (byDe) return byDe;
  }

  return null;
}

function initGeminiClient(options: GeminiHandlerOptions): {
  ai: Pick<GoogleGenAI, 'models'> | null;
  authMode: GeminiAuthMode;
} {
  if (options.clientOverride) {
    return {
      ai: options.clientOverride,
      authMode: options.vertexai ? 'vertexai' : 'api-key',
    };
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (options.vertexai && options.project) {
    return {
      ai: new GoogleGenAI({
        vertexai: true,
        project: options.project,
        location: options.location || DEFAULT_LOCATION,
        httpOptions: { timeout: timeoutMs },
      }),
      authMode: 'vertexai',
    };
  }

  if (options.apiKey) {
    return {
      ai: new GoogleGenAI({
        apiKey: options.apiKey,
        httpOptions: { timeout: timeoutMs },
      }),
      authMode: 'api-key',
    };
  }

  return { ai: null, authMode: 'none' };
}

export function createGeminiApiHandler(options: GeminiHandlerOptions): GeminiApiHandler {
  const model = options.model || DEFAULT_MODEL;
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const isProd = Boolean(options.isProduction);
  const project = options.project;
  const location = options.location || DEFAULT_LOCATION;
  const redis = options.redis;
  const rateLimitPerMinute = options.rateLimitPerMinute ?? DEFAULT_RATE_LIMIT_PER_MIN;
  const scanCacheTtlSec = options.scanCacheTtlSec ?? DEFAULT_SCAN_CACHE_TTL_SEC;
  const { ai, authMode } = initGeminiClient(options);

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const urlPath = (req.url ?? '').split('?')[0];
    const method = req.method ?? 'GET';

    if (urlPath === '/api/health' && (method === 'GET' || method === 'HEAD')) {
      const redisStatus = redis?.enabled
        ? await Promise.race([
            redis.ping().then((p) => ({
              enabled: true,
              mode: redis.mode,
              connected: p.ok,
              ...(p.latencyMs !== undefined ? { latencyMs: p.latencyMs } : {}),
            })),
            new Promise<{ enabled: boolean; mode: string; connected: boolean }>((resolve) =>
              setTimeout(() => resolve({ enabled: true, mode: redis.mode, connected: false }), 500),
            ),
          ])
        : { enabled: false, mode: 'disabled', connected: false };

      sendJson(
        res,
        200,
        {
          ok: true,
          geminiConfigured: Boolean(ai),
          authMode,
          model,
          redis: redisStatus,
        },
        method === 'HEAD',
      );
      return true;
    }

    if (urlPath === '/api/identify-pokemon' && method === 'POST') {
      const startedAt = Date.now();
      const traceFields = extractTraceFields(req, project);

      if (!ai) {
        sendJson(res, 503, {
          error: 'GEMINI_API_KEY_MISSING',
          message: isProd
            ? 'Gemini scanner is not configured on the server.'
            : 'Add GEMINI_API_KEY to your .env file to enable live Gemini webcam scanning.',
        });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req, maxBodyBytes);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'INVALID_REQUEST';
        if (message === 'PAYLOAD_TOO_LARGE') {
          log('WARNING', 'Rejected oversized image payload', {
            route: '/api/identify-pokemon',
            maxBodyBytes,
            ...traceFields,
          });
          res.setHeader('Connection', 'close');
          sendJson(res, 413, {
            error: 'PAYLOAD_TOO_LARGE',
            message: 'Image is too large. Please use a smaller photo.',
          });
          return true;
        }
        sendJson(res, 400, {
          error: 'INVALID_JSON',
          message: 'Could not read image request.',
        });
        return true;
      }

      const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';

      if (!rawImage) {
        sendJson(res, 400, {
          error: 'IMAGE_REQUIRED',
          message: 'Please capture or upload an image first.',
        });
        return true;
      }

      const { base64, mimeType } = stripDataUrlPrefix(rawImage, rawMime);
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
      const safeMime = allowedMimes.has(mimeType) ? mimeType : 'image/jpeg';

      const imageHash = crypto
        .createHash('sha256')
        .update(`${safeMime}:${base64}`)
        .digest('hex');
      const scanCacheKey = `scan:img:${imageHash}`;

      if (redis?.isReady() && scanCacheTtlSec > 0) {
        const cachedRaw = await redis.get(scanCacheKey);
        if (cachedRaw) {
          try {
            const cachedPayload = JSON.parse(cachedRaw) as Record<string, unknown>;
            log('INFO', 'Gemini scan served from Redis cache', {
              route: '/api/identify-pokemon',
              cacheHit: true,
              latencyMs: Date.now() - startedAt,
              model,
              authMode,
              ...traceFields,
            });
            res.setHeader('X-Scan-Cache', 'HIT');
            sendJson(res, 200, cachedPayload);
            return true;
          } catch {
            // Ignore malformed cached payload and re-query Gemini
          }
        }
      }

      if (redis?.isReady() && rateLimitPerMinute > 0) {
        const forwarded = req.headers['x-forwarded-for'];
        const clientIp = (
          Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? '')
        )
          .split(',')[0]
          .trim() || req.socket.remoteAddress || 'unknown';
        const minuteBucket = Math.floor(Date.now() / 60_000);
        const count = await redis.incrWithTtl(`rl:scan:${clientIp}:${minuteBucket}`, 65);
        if (count !== null && count > rateLimitPerMinute) {
          log('WARNING', 'Gemini scan rate limit exceeded', {
            route: '/api/identify-pokemon',
            clientIp,
            count,
            limit: rateLimitPerMinute,
            ...traceFields,
          });
          res.setHeader('Retry-After', '60');
          sendJson(res, 429, {
            error: 'RATE_LIMITED',
            message: 'Too many scans right now! Wait a moment and try again.',
          });
          return true;
        }
      }

      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: base64,
                  },
                },
                {
                  text: [
                    'You are a friendly Pokédex scanner inside a kids app for a 7-year-old.',
                    'Look carefully at the image. It might show a Pokémon plushie, trading card, toy figure, drawing, book page, sticker, or screen.',
                    'If you recognize a Pokémon, set found=true and provide its official National Pokédex ID (1 to 1025), English name, German name, confidence ("high", "medium", or "low"), and ONE short, cheerful, kid-safe fun fact in English (funFactEn) and German (funFactDe).',
                    'If it is a regional form (alola, galar, hisui, paldea) or mega evolution, set regionTag to that tag (otherwise null). If it is clearly a shiny color variant, set isShiny=true (otherwise false).',
                    'If there is no Pokémon visible or you cannot tell which one it is, set found=false and give a friendly tip in hintEn and hintDe (for example, hold it closer to the camera in good light).',
                    'Always respond strictly matching the JSON schema.',
                  ].join(' '),
                },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                found: { type: Type.BOOLEAN },
                pokemonId: { type: Type.INTEGER, nullable: true },
                nameEn: { type: Type.STRING, nullable: true },
                nameDe: { type: Type.STRING, nullable: true },
                regionTag: { type: Type.STRING, nullable: true },
                isShiny: { type: Type.BOOLEAN, nullable: true },
                confidence: { type: Type.STRING, nullable: true },
                funFactEn: { type: Type.STRING, nullable: true },
                funFactDe: { type: Type.STRING, nullable: true },
                hintEn: { type: Type.STRING, nullable: true },
                hintDe: { type: Type.STRING, nullable: true },
              },
              required: ['found'],
            },
          },
        });

        const rawText = response.text ?? '';
        const parsed = JSON.parse(rawText) as {
          found: boolean;
          pokemonId?: number | null;
          nameEn?: string | null;
          nameDe?: string | null;
          regionTag?: string | null;
          isShiny?: boolean | null;
          confidence?: string | null;
          funFactEn?: string | null;
          funFactDe?: string | null;
          hintEn?: string | null;
          hintDe?: string | null;
        };

        if (!parsed.found) {
          log('INFO', 'Gemini scan completed with no match', {
            route: '/api/identify-pokemon',
            found: false,
            latencyMs: Date.now() - startedAt,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 200, {
            found: false,
            hintEn:
              parsed.hintEn ||
              'I could not spot a Pokémon yet. Hold it closer to the camera in bright light!',
            hintDe:
              parsed.hintDe ||
              'Ich konnte noch kein Pokémon erkennen. Halt es näher an die Kamera mit gutem Licht!',
          });
          return true;
        }

        const catalog = await loadPokemonCatalog();
        const match = findOfficialPokemon(
          catalog,
          parsed.pokemonId,
          parsed.nameEn,
          parsed.nameDe,
        );

        if (!match) {
          log('INFO', 'Gemini scan returned unmatched species', {
            route: '/api/identify-pokemon',
            found: false,
            latencyMs: Date.now() - startedAt,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 200, {
            found: false,
            hintEn:
              parsed.hintEn ||
              'I saw something cool, but I could not match it to the Pokédex. Try another angle!',
            hintDe:
              parsed.hintDe ||
              'Ich habe etwas Cooles gesehen, aber nicht im Pokédex gefunden. Versuch einen anderen Winkel!',
          });
          return true;
        }

        let matchedForm: PokemonFormRecord | null = null;
        const normalizedTag = (parsed.regionTag ?? '').trim().toLowerCase();
        const combinedNames = `${parsed.nameEn ?? ''} ${parsed.nameDe ?? ''}`.toLowerCase();
        if (match.forms && match.forms.length > 0) {
          matchedForm =
            match.forms.find((f) => normalizedTag && f.tag === normalizedTag) ??
            match.forms.find(
              (f) =>
                combinedNames.includes(f.nameEn.toLowerCase()) ||
                combinedNames.includes(f.nameDe.toLowerCase()),
            ) ??
            null;
        }

        const displayNameEn = matchedForm ? matchedForm.nameEn : match.nameEn;
        const displayNameDe = matchedForm ? matchedForm.nameDe : match.nameDe;

        log('INFO', 'Gemini scan identified Pokemon', {
          route: '/api/identify-pokemon',
          found: true,
          pokemonId: match.id,
          formId: matchedForm ? matchedForm.formId : null,
          latencyMs: Date.now() - startedAt,
          model,
          authMode,
          ...traceFields,
        });

        const successPayload = {
          found: true,
          pokemon: match,
          form: matchedForm,
          formId: matchedForm ? matchedForm.formId : null,
          shiny: Boolean(parsed.isShiny),
          confidence: parsed.confidence || 'medium',
          funFactEn:
            parsed.funFactEn ||
            `${displayNameEn} is a Pokémon from Generation ${match.generation}!`,
          funFactDe:
            parsed.funFactDe ||
            `${displayNameDe} ist ein Pokémon aus Generation ${match.generation}!`,
          isDemo: false,
        };

        if (redis?.isReady() && scanCacheTtlSec > 0) {
          void redis.set(scanCacheKey, JSON.stringify(successPayload), scanCacheTtlSec);
        }

        res.setHeader('X-Scan-Cache', 'MISS');
        sendJson(res, 200, successPayload);
      } catch (err) {
        const rawMessage = err instanceof Error ? err.message : '';
        const errStatus =
          typeof err === 'object' &&
          err !== null &&
          'status' in err &&
          typeof (err as { status?: unknown }).status === 'number'
            ? (err as { status: number }).status
            : undefined;

        let parsedCode: number | undefined = errStatus;
        let parsedStatusText = '';
        let parsedDetails = rawMessage;

        try {
          const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]) as {
              error?: { code?: number; status?: string; message?: string };
            };
            if (typeof parsed.error?.code === 'number') parsedCode = parsed.error.code;
            if (typeof parsed.error?.status === 'string') parsedStatusText = parsed.error.status;
            if (typeof parsed.error?.message === 'string') parsedDetails = parsed.error.message;
          }
        } catch {
          // Keep raw message if not JSON
        }

        const lower = `${parsedStatusText} ${parsedDetails}`.toLowerCase();
        const latencyMs = Date.now() - startedAt;

        const isTimeout =
          (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
          parsedCode === 504 ||
          lower.includes('timeout') ||
          lower.includes('timed out') ||
          lower.includes('aborted');

        if (isTimeout) {
          log('ERROR', 'Gemini request timed out', {
            route: '/api/identify-pokemon',
            statusCode: 504,
            errorCode: 'GEMINI_TIMEOUT',
            latencyMs,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 504, {
            error: 'GEMINI_TIMEOUT',
            message: 'Gemini took too long to respond. Please try again.',
          });
          return true;
        }

        if (parsedCode === 402 || lower.includes('prepayment credits')) {
          log('ERROR', 'Gemini billing depleted', {
            route: '/api/identify-pokemon',
            statusCode: 402,
            errorCode: 'GEMINI_BILLING_DEPLETED',
            latencyMs,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 402, {
            error: 'GEMINI_BILLING_DEPLETED',
            message: isProd
              ? 'Gemini billing credits are depleted. Please contact the app administrator.'
              : 'Google AI Studio reports prepayment credits are depleted (402). Top up credits or use a free-tier project key at https://aistudio.google.com/projects.',
          });
          return true;
        }

        if (parsedCode === 429 || parsedStatusText === 'RESOURCE_EXHAUSTED') {
          log('ERROR', 'Gemini quota exceeded', {
            route: '/api/identify-pokemon',
            statusCode: 429,
            errorCode: 'GEMINI_QUOTA_EXCEEDED',
            latencyMs,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 429, {
            error: 'GEMINI_QUOTA_EXCEEDED',
            message: 'Gemini rate limit or free quota reached (429). Wait a moment and try again.',
          });
          return true;
        }

        if (
          parsedCode === 401 ||
          parsedCode === 403 ||
          lower.includes('api_key_invalid') ||
          lower.includes('api key not valid')
        ) {
          log('ERROR', 'Gemini authentication failed', {
            route: '/api/identify-pokemon',
            statusCode: parsedCode ?? 401,
            errorCode: 'GEMINI_INVALID_KEY',
            latencyMs,
            model,
            authMode,
            ...traceFields,
          });
          sendJson(res, 401, {
            error: 'GEMINI_INVALID_KEY',
            message: isProd
              ? 'Gemini authentication failed. Please verify server credentials.'
              : 'Gemini rejected the API key (401/403). Check GEMINI_API_KEY in .env.',
          });
          return true;
        }

        if (parsedCode === 404 || lower.includes('model is not found')) {
          log('ERROR', 'Gemini model not found', {
            route: '/api/identify-pokemon',
            statusCode: 404,
            errorCode: 'GEMINI_MODEL_NOT_FOUND',
            latencyMs,
            model,
            authMode,
            location: authMode === 'vertexai' ? location : undefined,
            providerMessage: parsedDetails || undefined,
            ...traceFields,
          });
          sendJson(res, 404, {
            error: 'GEMINI_MODEL_NOT_FOUND',
            message: isProd
              ? 'Configured Gemini model is unavailable.'
              : 'Gemini model not found (404). Check GEMINI_MODEL in .env (default: gemini-3.5-flash).',
          });
          return true;
        }

        log('ERROR', 'Gemini request failed', {
          route: '/api/identify-pokemon',
          statusCode: parsedCode ?? 502,
          errorCode: 'GEMINI_REQUEST_FAILED',
          providerStatus: parsedStatusText || undefined,
          providerMessage: parsedDetails || undefined,
          latencyMs,
          model,
          authMode,
          location: authMode === 'vertexai' ? location : undefined,
          ...traceFields,
        });
        sendJson(res, 502, {
          error: 'GEMINI_REQUEST_FAILED',
          message: 'Could not reach Gemini right now. Please try again shortly.',
        });
      }
      return true;
    }

    if (urlPath === '/api/story' && method === 'POST') {
      const startedAt = Date.now();
      const traceFields = extractTraceFields(req, project);

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req, 64 * 1024);
      } catch {
        sendJson(res, 400, { error: 'INVALID_JSON', message: 'Invalid story request.' });
        return true;
      }

      const rawPlace = typeof body.place === 'string' ? body.place : 'forest';
      const place =
        rawPlace === 'forest' || rawPlace === 'beach' || rawPlace === 'snow' || rawPlace === 'castle'
          ? rawPlace
          : 'forest';
      const rawStep = Number(body.step);
      const step: 1 | 2 | 3 = rawStep >= 3 ? 3 : rawStep === 2 ? 2 : 1;

      const rawBuddies = Array.isArray(body.buddies) ? body.buddies.slice(0, 2) : [];
      const buddies = rawBuddies
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const b = item as Record<string, unknown>;
          const nameEn = typeof b.nameEn === 'string' ? b.nameEn.slice(0, 32) : 'Pikachu';
          const nameDe = typeof b.nameDe === 'string' ? b.nameDe.slice(0, 32) : nameEn;
          return { nameEn, nameDe };
        })
        .filter((b): b is { nameEn: string; nameDe: string } => Boolean(b));
      const heroEn = buddies.map((b) => b.nameEn).join(' and ') || 'Pikachu';
      const heroDe = buddies.map((b) => b.nameDe).join(' und ') || 'Pikachu';
      const previousSummary = typeof body.previousSummary === 'string' ? body.previousSummary.slice(0, 400) : '';
      const chosenOption = typeof body.chosenOption === 'string' ? body.chosenOption.slice(0, 120) : '';

      const placeLabels: Record<string, { en: string; de: string }> = {
        forest: { en: 'sunny magic forest', de: 'sonnigen Zauberwald' },
        beach: { en: 'sparkling beach', de: 'glitzernden Strand' },
        snow: { en: 'cozy snowy peak', de: 'kuscheligen Schneegipfel' },
        castle: { en: 'friendly cloud castle', de: 'freundlichen Wolkenschloss' },
      };

      const buildFallbackStory = () => {
        const p = placeLabels[place];
        if (step === 1) {
          return {
            titleEn: `Adventure in the ${place.charAt(0).toUpperCase() + place.slice(1)}`,
            titleDe: `Abenteuer im ${place === 'beach' ? 'Strand' : place === 'forest' ? 'Wald' : place === 'snow' ? 'Schnee' : 'Schloss'}`,
            textEn: `${heroEn} stepped happily into the ${p.en}! A sparkling trail led past a singing tree and a shiny chest.`,
            textDe: `${heroDe} hüpfte fröhlich in den ${p.de}! Ein Glitzerpfad führte vorbei an einem singenden Baum und einer bunten Truhe.`,
            choices: [
              { icon: 'sparkles', labelEn: 'Open chest', labelDe: 'Truhe öffnen' },
              { icon: 'music', labelEn: 'Follow song', labelDe: 'Musik folgen' },
            ],
            isEnding: false,
            isFallback: true,
          };
        }
        if (step === 2) {
          return {
            titleEn: 'A Surprise Friend!',
            titleDe: 'Ein neuer Freund!',
            textEn: `${chosenOption ? `After picking "${chosenOption}", ` : ''}${heroEn} discovered a cheerful baby Pokémon tossing rainbow berries into the air!`,
            textDe: `${heroDe} entdeckte ein fröhliches Baby-Pokémon, das Regenbogen-Beeren in die Luft warf! Es lud zum Spielen ein.`,
            choices: [
              { icon: 'berry', labelEn: 'Share berries', labelDe: 'Beeren teilen' },
              { icon: 'star', labelEn: 'Dance together', labelDe: 'Zusammen tanzen' },
            ],
            isEnding: false,
            isFallback: true,
          };
        }
        return {
          titleEn: 'Best Friends Forever!',
          titleDe: 'Beste Freunde für immer!',
          textEn: `${heroEn} laughed and danced under a glowing golden sky. Everyone shared sweet berries and cheered!`,
          textDe: `${heroDe} lachte und tanzte unter einem goldenen Himmel. Alle teilten süße Beeren und jubelten laut!`,
          choices: [],
          isEnding: true,
          isFallback: true,
        };
      };

      if (redis?.isReady()) {
        const forwarded = req.headers['x-forwarded-for'];
        const clientIp =
          (Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? ''))
            .split(',')[0]
            .trim() || req.socket.remoteAddress || 'unknown';
        const minuteBucket = Math.floor(Date.now() / 60_000);
        const count = await redis.incrWithTtl(`rl:story:${clientIp}:${minuteBucket}`, 65);
        if (count !== null && count > 30) {
          res.setHeader('Retry-After', '60');
          sendJson(res, 429, { error: 'RATE_LIMITED', message: 'Too many stories right now. Wait a moment!' });
          return true;
        }
      }

      if (!ai) {
        sendJson(res, 200, buildFallbackStory());
        return true;
      }

      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: [
                    'Write chapter',
                    String(step),
                    'of a 3-chapter cheerful, gentle, kid-safe Pokémon story for a 7-year-old.',
                    `Heroes (EN): ${heroEn}. Heroes (DE): ${heroDe}.`,
                    `Setting: ${placeLabels[place].en}.`,
                    previousSummary ? `Previous chapter summary: ${previousSummary}.` : '',
                    chosenOption ? `Kid chose: ${chosenOption}.` : '',
                    'Keep textEn and textDe to 2-3 very short, easy sentences.',
                    step < 3
                      ? 'Provide exactly 2 short choices (2-3 words max per label). Allowed icon values: berry, star, music, sparkles, heart, rainbow, gift, leaf.'
                      : 'This is the happy ending! Return an empty choices array and isEnding=true.',
                    'Respond strictly with JSON matching the schema.',
                  ]
                    .filter(Boolean)
                    .join(' '),
                },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titleEn: { type: Type.STRING },
                titleDe: { type: Type.STRING },
                textEn: { type: Type.STRING },
                textDe: { type: Type.STRING },
                isEnding: { type: Type.BOOLEAN },
                choices: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      icon: { type: Type.STRING },
                      labelEn: { type: Type.STRING },
                      labelDe: { type: Type.STRING },
                    },
                    required: ['icon', 'labelEn', 'labelDe'],
                  },
                },
              },
              required: ['titleEn', 'titleDe', 'textEn', 'textDe', 'choices', 'isEnding'],
            },
          },
        });

        const parsed = JSON.parse(response.text ?? '{}') as {
          titleEn?: string;
          titleDe?: string;
          textEn?: string;
          textDe?: string;
          choices?: Array<{ icon?: string; labelEn?: string; labelDe?: string }>;
          isEnding?: boolean;
        };

        const choices =
          step >= 3
            ? []
            : Array.isArray(parsed.choices) && parsed.choices.length > 0
              ? parsed.choices.slice(0, 2).map((c) => ({
                  icon: typeof c.icon === 'string' ? c.icon : 'sparkles',
                  labelEn: typeof c.labelEn === 'string' ? c.labelEn.slice(0, 32) : 'Next',
                  labelDe: typeof c.labelDe === 'string' ? c.labelDe.slice(0, 32) : 'Weiter',
                }))
              : buildFallbackStory().choices;

        log('INFO', 'Generated Gemini story chapter', {
          route: '/api/story',
          place,
          step,
          latencyMs: Date.now() - startedAt,
          model,
          ...traceFields,
        });

        sendJson(res, 200, {
          titleEn: parsed.titleEn || 'Pokémon Adventure',
          titleDe: parsed.titleDe || 'Pokémon-Abenteuer',
          textEn: parsed.textEn || buildFallbackStory().textEn,
          textDe: parsed.textDe || buildFallbackStory().textDe,
          choices,
          isEnding: step >= 3,
          isFallback: false,
        });
      } catch (err) {
        log('WARNING', 'Story generation fell back to local story', {
          route: '/api/story',
          error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
          ...traceFields,
        });
        sendJson(res, 200, buildFallbackStory());
      }
      return true;
    }

    if (urlPath === '/api/judge-drawing' && method === 'POST') {
      const startedAt = Date.now();
      const traceFields = extractTraceFields(req, project);

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req, maxBodyBytes);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'INVALID_JSON';
        sendJson(res, message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
          error: message,
          message: message === 'PAYLOAD_TOO_LARGE' ? 'Drawing is too large.' : 'Invalid drawing request.',
        });
        return true;
      }

      const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
      if (!rawImage) {
        sendJson(res, 400, { error: 'IMAGE_REQUIRED', message: 'Please draw something first!' });
        return true;
      }

      const targetObj =
        body.targetPokemon && typeof body.targetPokemon === 'object'
          ? (body.targetPokemon as Record<string, unknown>)
          : null;
      const targetNameEn = typeof targetObj?.nameEn === 'string' ? targetObj.nameEn : '';
      const targetNameDe = typeof targetObj?.nameDe === 'string' ? targetObj.nameDe : '';
      const targetId = typeof targetObj?.id === 'number' ? targetObj.id : null;

      const fallbackPraise = {
        guessedNameEn: targetNameEn || 'Mystery Pokémon',
        guessedNameDe: targetNameDe || 'Geheimnis-Pokémon',
        pokemonId: targetId,
        praiseEn: 'Wow, super colorful drawing! You are an amazing Pokémon artist!',
        praiseDe: 'Wow, ein super tolles Bild! Du bist ein echter Pokémon-Künstler!',
        stars: 5,
        isFallback: true,
      };

      if (redis?.isReady() && rateLimitPerMinute > 0) {
        const forwarded = req.headers['x-forwarded-for'];
        const clientIp =
          (Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? ''))
            .split(',')[0]
            .trim() || req.socket.remoteAddress || 'unknown';
        const minuteBucket = Math.floor(Date.now() / 60_000);
        const count = await redis.incrWithTtl(`rl:draw:${clientIp}:${minuteBucket}`, 65);
        if (count !== null && count > rateLimitPerMinute) {
          res.setHeader('Retry-After', '60');
          sendJson(res, 429, { error: 'RATE_LIMITED', message: 'Too many drawings right now. Wait a moment!' });
          return true;
        }
      }

      if (!ai) {
        sendJson(res, 200, fallbackPraise);
        return true;
      }

      const { base64, mimeType } = stripDataUrlPrefix(rawImage, rawMime);
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
      const safeMime = allowedMimes.has(mimeType) ? mimeType : 'image/jpeg';

      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: safeMime, data: base64 } },
                {
                  text: [
                    'You are a super kind, enthusiastic art teacher inside a Pokémon app for a 7-year-old.',
                    'Look at this kid drawing. Guess which Pokémon it looks like (or celebrate it warmly).',
                    targetNameEn ? `Hint: the kid may have drawn or traced ${targetNameEn} (${targetNameDe}).` : '',
                    'Always give warm, joyful, encouraging praise in 1-2 short sentences in English (praiseEn) and German (praiseDe).',
                    'Give 3, 4, or 5 stars (never below 3!). Respond strictly matching the JSON schema.',
                  ]
                    .filter(Boolean)
                    .join(' '),
                },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                guessedNameEn: { type: Type.STRING },
                guessedNameDe: { type: Type.STRING },
                pokemonId: { type: Type.INTEGER, nullable: true },
                praiseEn: { type: Type.STRING },
                praiseDe: { type: Type.STRING },
                stars: { type: Type.INTEGER },
              },
              required: ['guessedNameEn', 'guessedNameDe', 'praiseEn', 'praiseDe', 'stars'],
            },
          },
        });

        const parsed = JSON.parse(response.text ?? '{}') as {
          guessedNameEn?: string;
          guessedNameDe?: string;
          pokemonId?: number | null;
          praiseEn?: string;
          praiseDe?: string;
          stars?: number;
        };
        const rawStars = typeof parsed.stars === 'number' ? Math.round(parsed.stars) : 5;
        const stars = Math.min(5, Math.max(3, rawStars));

        log('INFO', 'Judged kid drawing with Gemini', {
          route: '/api/judge-drawing',
          stars,
          latencyMs: Date.now() - startedAt,
          model,
          ...traceFields,
        });

        sendJson(res, 200, {
          guessedNameEn: parsed.guessedNameEn || fallbackPraise.guessedNameEn,
          guessedNameDe: parsed.guessedNameDe || fallbackPraise.guessedNameDe,
          pokemonId: typeof parsed.pokemonId === 'number' ? parsed.pokemonId : targetId,
          praiseEn: parsed.praiseEn || fallbackPraise.praiseEn,
          praiseDe: parsed.praiseDe || fallbackPraise.praiseDe,
          stars,
          isFallback: false,
        });
      } catch (err) {
        log('WARNING', 'Drawing judge fell back to praise', {
          route: '/api/judge-drawing',
          error: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
          ...traceFields,
        });
        sendJson(res, 200, fallbackPraise);
      }
      return true;
    }

    return false;
  };

  return {
    handle,
    preloadCatalog: preloadPokemonCatalog,
    authMode,
    model,
    configured: Boolean(ai),
  };
}
