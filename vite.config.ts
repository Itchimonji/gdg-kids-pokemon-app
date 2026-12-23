import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { geminiApiPlugin } from './server/geminiMiddleware.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
  const model = env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  const vertexaiFlag = env.GOOGLE_GENAI_USE_VERTEXAI || process.env.GOOGLE_GENAI_USE_VERTEXAI || '';
  const project =
    env.GOOGLE_CLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    env.GCLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    '';
  const location =
    env.GOOGLE_CLOUD_LOCATION || process.env.GOOGLE_CLOUD_LOCATION || 'europe-west3';

  return {
    plugins: [
      react(),
      geminiApiPlugin({
        apiKey,
        model,
        vertexai: vertexaiFlag === 'true' || vertexaiFlag === '1',
        project,
        location,
        env: { ...process.env, ...env },
      }),
    ],
    server: {
      port: 5173,
      host: true,
    },
    preview: {
      port: 4173,
      host: true,
    },
  };
});
