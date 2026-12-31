import { isValidProvider, isValidTool, normalizeTone } from './tools.js';

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}

export class ProviderUnavailableError extends Error {
  constructor(message, { provider, cause } = {}) {
    super(message);
    this.name = 'ProviderUnavailableError';
    this.status = 503;
    this.provider = provider;
    if (cause) {
      this.cause = cause;
    }
  }
}

export function createRouter({ litert, gemini, mock, config = {} }) {
  const host = config.host || '127.0.0.1';
  const port = Number(config.port || 8790);

  async function getHealth() {
    const litertHealth = await litert.checkHealth();
    const geminiHealth = gemini.checkHealth();
    const mockHealth = mock.checkHealth();

    let activeProvider = 'mock';
    if (litertHealth.reachable) {
      activeProvider = 'litert';
    } else if (geminiHealth.configured) {
      activeProvider = 'gemini';
    }

    return {
      ok: true,
      service: 'myaihub-bridge',
      host,
      port,
      activeProvider,
      providers: {
        litert: litertHealth,
        gemini: geminiHealth,
        mock: mockHealth,
      },
    };
  }

  async function generate(body = {}) {
    const startedAt = Date.now();
    const tool = body?.tool;
    const rawPrompt = body?.prompt;
    const provider = body?.provider ?? 'auto';
    const tone = normalizeTone(body?.tone);
    const previousInteractionId =
      typeof body?.previousInteractionId === 'string' && body.previousInteractionId.trim()
        ? body.previousInteractionId.trim()
        : undefined;

    if (!isValidTool(tool)) {
      throw new ValidationError(
        `Invalid tool "${String(tool)}". Expected one of: ai-writer, marketing-assistant, idea-generator, reply-assistant.`
      );
    }
    if (typeof rawPrompt !== 'string' || !rawPrompt.trim()) {
      throw new ValidationError('Prompt must be a non-empty string.');
    }
    if (!isValidProvider(provider)) {
      throw new ValidationError(
        `Invalid provider "${String(provider)}". Expected one of: auto, litert, gemini, mock.`
      );
    }

    const prompt = rawPrompt.trim();
    const routeSteps = [
      {
        type: 'route_decision',
        status: 'done',
        summary: `Routing request (mode: ${provider}, tool: ${tool})`,
        detail: previousInteractionId
          ? `Continuation requested from ${previousInteractionId}`
          : 'New interaction turn',
      },
    ];

    let result;

    if (provider === 'litert') {
      try {
        result = await litert.generate({ tool, prompt, tone, previousInteractionId });
      } catch (error) {
        throw new ProviderUnavailableError(
          `LiteRT-LM provider unavailable: ${error instanceof Error ? error.message : String(error)}`,
          { provider: 'litert', cause: error }
        );
      }
    } else if (provider === 'gemini') {
      if (!gemini.isConfigured()) {
        throw new ProviderUnavailableError(
          'Gemini Interactions API is not configured. Set GEMINI_API_KEY in server/.env.',
          { provider: 'gemini' }
        );
      }
      try {
        result = await gemini.generate({ tool, prompt, tone, previousInteractionId });
      } catch (error) {
        throw new ProviderUnavailableError(
          `Gemini Interactions API unavailable: ${error instanceof Error ? error.message : String(error)}`,
          { provider: 'gemini', cause: error }
        );
      }
    } else if (provider === 'mock') {
      result = await mock.generate({ tool, prompt, tone, previousInteractionId });
    } else {
      // Auto routing priority: litert -> gemini -> mock
      let resolved = false;

      const litertHealth = await litert.checkHealth();
      if (litertHealth.reachable) {
        try {
          result = await litert.generate({ tool, prompt, tone, previousInteractionId });
          resolved = true;
        } catch (error) {
          routeSteps.push({
            type: 'provider_fallback',
            status: 'fallback',
            summary: 'LiteRT-LM call failed; trying next provider',
            detail: error instanceof Error ? error.message : String(error),
          });
        }
      } else {
        routeSteps.push({
          type: 'provider_fallback',
          status: 'skipped',
          summary: 'LiteRT-LM server unreachable on local port',
          detail: litertHealth.error || litert.baseUrl,
        });
      }

      if (!resolved && gemini.isConfigured()) {
        try {
          result = await gemini.generate({ tool, prompt, tone, previousInteractionId });
          resolved = true;
        } catch (error) {
          routeSteps.push({
            type: 'provider_fallback',
            status: 'fallback',
            summary: 'Gemini Interactions API failed; falling back to mock',
            detail: error instanceof Error ? error.message : String(error),
          });
        }
      } else if (!resolved) {
        routeSteps.push({
          type: 'provider_fallback',
          status: 'skipped',
          summary: 'Gemini API key not configured; falling back to mock',
          detail: 'Set GEMINI_API_KEY in server/.env to enable cloud Gemini routing',
        });
      }

      if (!resolved) {
        result = await mock.generate({ tool, prompt, tone, previousInteractionId });
      }
    }

    const latencyMs = Math.max(0, Date.now() - startedAt);
    return {
      output: result.output,
      tool,
      tone,
      provider: result.provider,
      model: result.model,
      interactionId: result.interactionId,
      previousInteractionId: previousInteractionId || null,
      latencyMs,
      steps: [...routeSteps, ...(Array.isArray(result.steps) ? result.steps : [])],
    };
  }

  return {
    getHealth,
    generate,
  };
}
