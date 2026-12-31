import { composeSystemPrompt, composeUserPrompt } from '../tools.js';

const DEFAULT_LITERT_BASE_URL = 'http://127.0.0.1:9379';
const DEFAULT_LITERT_MODEL = 'gemma4-12b';

function trimTrailingSlash(url) {
  return url.replace(/\/+$/, '');
}

export function createLitertProvider({
  baseUrl = DEFAULT_LITERT_BASE_URL,
  model = DEFAULT_LITERT_MODEL,
  fetchImpl = globalThis.fetch,
  healthTimeoutMs = 1000,
  requestTimeoutMs = 30000,
} = {}) {
  const normalizedBaseUrl = trimTrailingSlash(baseUrl);

  async function checkHealth({ timeoutMs = healthTimeoutMs } = {}) {
    try {
      const response = await fetchImpl(`${normalizedBaseUrl}/v1/models`, {
        method: 'GET',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        return {
          configured: true,
          reachable: false,
          baseUrl: normalizedBaseUrl,
          model,
          models: [],
          error: `HTTP ${response.status}`,
        };
      }
      const data = await response.json().catch(() => ({}));
      const models = Array.isArray(data?.data)
        ? data.data.map((item) => item?.id).filter(Boolean)
        : [];
      return {
        configured: true,
        reachable: true,
        baseUrl: normalizedBaseUrl,
        model,
        models,
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        baseUrl: normalizedBaseUrl,
        model,
        models: [],
        error: error instanceof Error ? error.message : 'Unable to reach LiteRT-LM server',
      };
    }
  }

  async function generate({ tool, prompt, tone, previousInteractionId }) {
    const endpoint = `${normalizedBaseUrl}/v1/chat/completions`;
    const body = {
      model,
      messages: [
        { role: 'system', content: composeSystemPrompt(tool, tone) },
        { role: 'user', content: composeUserPrompt(tool, prompt, tone) },
      ],
    };

    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(requestTimeoutMs),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(
        `LiteRT-LM returned HTTP ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ''}`
      );
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    const output = Array.isArray(content)
      ? content
          .map((part) => (typeof part === 'string' ? part : part?.text ?? ''))
          .join('')
          .trim()
      : String(content ?? '').trim();

    if (!output) {
      throw new Error('LiteRT-LM returned an empty completion');
    }

    const resolvedModel = data?.model || model;
    const steps = [
      {
        type: 'provider_request',
        status: 'done',
        summary: `POST ${endpoint}`,
        detail: `Model: ${resolvedModel}${
          previousInteractionId
            ? ' (Note: stateless OpenAI-compatible endpoint; previousInteractionId ignored locally)'
            : ''
        }`,
      },
      {
        type: 'model_output',
        status: 'done',
        summary: `Received ${output.length} chars from LiteRT-LM`,
        detail: `Resolved model: ${resolvedModel}`,
      },
    ];

    return {
      output,
      provider: 'litert',
      model: resolvedModel,
      interactionId: undefined,
      steps,
    };
  }

  return {
    baseUrl: normalizedBaseUrl,
    model,
    checkHealth,
    generate,
  };
}
