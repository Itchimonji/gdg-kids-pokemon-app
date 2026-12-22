import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import { createAssetProxyHandler } from './assetProxy.js';
import { createGeminiApiHandler, type GeminiHandlerOptions } from './geminiHandler.js';

function attachMiddleware(
  server: ViteDevServer | PreviewServer,
  options: GeminiHandlerOptions,
): void {
  const assetProxy = createAssetProxyHandler({ project: options.project });
  const api = createGeminiApiHandler({
    ...options,
    isProduction: false,
  });

  server.middlewares.use(async (req, res, next) => {
    const assetHandled = await assetProxy(req, res);
    if (assetHandled) return;

    const handled = await api.handle(req, res);
    if (!handled) {
      next();
    }
  });
}

export function geminiApiPlugin(options: GeminiHandlerOptions): Plugin {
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
