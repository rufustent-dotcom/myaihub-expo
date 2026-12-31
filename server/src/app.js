import cors from 'cors';
import express from 'express';
import { createGeminiProvider } from './providers/gemini.js';
import { createLitertProvider } from './providers/litert.js';
import { createMockProvider } from './providers/mock.js';
import { createRouter, ProviderUnavailableError, ValidationError } from './router.js';

export function createApp({
  host = process.env.HOST || '127.0.0.1',
  port = Number(process.env.PORT || 8790),
  litertBaseUrl = process.env.LITERT_BASE_URL || 'http://127.0.0.1:9379',
  litertModel = process.env.LITERT_MODEL || 'gemma4-12b',
  geminiApiKey = process.env.GEMINI_API_KEY || '',
  geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  litert = null,
  gemini = null,
  mock = null,
} = {}) {
  const litertProvider = litert || createLitertProvider({ baseUrl: litertBaseUrl, model: litertModel });
  const geminiProvider = gemini || createGeminiProvider({ apiKey: geminiApiKey, model: geminiModel });
  const mockProvider = mock || createMockProvider();

  const router = createRouter({
    litert: litertProvider,
    gemini: geminiProvider,
    mock: mockProvider,
    config: { host, port },
  });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res, next) => {
    try {
      const health = await router.getHealth();
      res.json(health);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/generate', async (req, res, next) => {
    try {
      const result = await router.generate(req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message, code: 'VALIDATION_ERROR' });
      return;
    }
    if (error instanceof ProviderUnavailableError) {
      res.status(503).json({
        error: error.message,
        code: 'PROVIDER_UNAVAILABLE',
        provider: error.provider,
      });
      return;
    }
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
      return;
    }
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}
