import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import { createAssetProxyHandler } from './assetProxy.js';
import { createGeminiApiHandler, type GeminiHandlerOptions } from './geminiHandler.js';
import { createRedisClient, resolveRedisConfigFromEnv } from './redisClient.js';
import { createRedisFeatureHandler } from './redisFeatureHandler.js';

export interface GeminiPluginOptions extends GeminiHandlerOptions {
  env?: NodeJS.ProcessEnv;
}

function attachMiddleware(
  server: ViteDevServer | PreviewServer,
  options: GeminiPluginOptions,
): void {
  const mergedEnv: NodeJS.ProcessEnv = options.env ?? process.env;
  const redis = createRedisClient(resolveRedisConfigFromEnv(mergedEnv), options.project);
  const adminToken = mergedEnv.ADMIN_TOKEN || undefined;

  const assetProxy = createAssetProxyHandler({ project: options.project, redis });
  const redisFeatures = createRedisFeatureHandler({ redis, adminToken, project: options.project });
  const api = createGeminiApiHandler({
    ...options,
    redis,
    isProduction: false,
  });

  server.httpServer?.once('close', () => {
    void redis.close();
  });

  server.middlewares.use(async (req, res, next) => {
    const assetHandled = await assetProxy(req, res);
    if (assetHandled) return;

    const featureHandled = await redisFeatures.handle(req, res);
    if (featureHandled) return;

    const handled = await api.handle(req, res);
    if (!handled) {
      next();
    }
  });
}

export function geminiApiPlugin(options: GeminiPluginOptions): Plugin {
  return {
    name: 'pokebuddy-gemini-api',
    configureServer(server) {
      attachMiddleware(server, options);
    },
    configurePreviewServer(server) {
      attachMiddleware(server, options);
    },
  };
}
