import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { extractTraceFields, log } from './logger.js';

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

  return {
    vertexai,
    project: env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT || '',
    location: env.GOOGLE_CLOUD_LOCATION || DEFAULT_LOCATION,
    apiKey: env.GEMINI_API_KEY || '',
    model: env.GEMINI_MODEL || DEFAULT_MODEL,
    maxBodyBytes,
    timeoutMs,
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
  const { ai, authMode } = initGeminiClient(options);

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const urlPath = (req.url ?? '').split('?')[0];
    const method = req.method ?? 'GET';

    if (urlPath === '/api/health' && (method === 'GET' || method === 'HEAD')) {
      sendJson(
        res,
        200,
        {
          ok: true,
          geminiConfigured: Boolean(ai),
          authMode,
          model,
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

        sendJson(res, 200, {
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
        });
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
