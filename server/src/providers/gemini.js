import { GoogleGenAI } from '@google/genai';
import { composeSystemPrompt, composeUserPrompt } from '../tools.js';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function extractOutputText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const texts = [];
  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step?.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && typeof block?.text === 'string') {
          texts.push(block.text);
        }
      }
    }
  }
  return texts.join('\n').trim();
}

function normalizeSteps(interaction) {
  const rawSteps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  if (rawSteps.length === 0) {
    return [
      {
        type: 'model_output',
        status: interaction?.status || 'done',
        summary: 'Gemini Interactions API completed',
        detail: interaction?.id ? `Interaction ID: ${interaction.id}` : undefined,
      },
    ];
  }

  return rawSteps.map((step) => {
    const type = typeof step?.type === 'string' ? step.type : 'step';
    const status = typeof step?.status === 'string' ? step.status : 'done';
    let summary = `${type.replace(/_/g, ' ')}`;
    let detail;

    if (Array.isArray(step?.content)) {
      const textParts = step.content
        .filter((part) => part?.type === 'text' && typeof part?.text === 'string')
        .map((part) => part.text);
      if (textParts.length > 0) {
        const joined = textParts.join(' ');
        summary = type === 'user_input' ? 'User input recorded' : 'Model output generated';
        detail = joined.length > 180 ? `${joined.slice(0, 177)}...` : joined;
      }
    } else if (typeof step?.name === 'string') {
      summary = `${type}: ${step.name}`;
      if (step?.arguments) {
        detail =
          typeof step.arguments === 'string'
            ? step.arguments
            : JSON.stringify(step.arguments).slice(0, 180);
      }
    }

    return detail ? { type, status, summary, detail } : { type, status, summary };
  });
}

export function createGeminiProvider({
  apiKey = '',
  model = DEFAULT_GEMINI_MODEL,
  client = null,
  clientFactory = (key) => new GoogleGenAI({ apiKey: key }),
} = {}) {
  const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  let cachedClient = client;

  function isConfigured() {
    return Boolean(cachedClient || trimmedKey);
  }

  function getClient() {
    if (!cachedClient) {
      if (!trimmedKey) {
        throw new Error('GEMINI_API_KEY is not configured');
      }
      cachedClient = clientFactory(trimmedKey);
    }
    return cachedClient;
  }

  function checkHealth() {
    return {
      configured: isConfigured(),
      reachable: isConfigured(),
      model,
      ...(isConfigured() ? {} : { error: 'GEMINI_API_KEY not set in server/.env' }),
    };
  }

  async function generate({ tool, prompt, tone, previousInteractionId }) {
    const ai = getClient();
    const input = `${composeSystemPrompt(tool, tone)}\n\n${composeUserPrompt(tool, prompt, tone)}`;

    const params = {
      model,
      input,
    };
    if (previousInteractionId) {
      params.previous_interaction_id = previousInteractionId;
    }

    const interaction = await ai.interactions.create(params);
    const output = extractOutputText(interaction);
    if (!output) {
      throw new Error('Gemini Interactions API returned no text output');
    }

    const steps = [];
    if (previousInteractionId) {
      steps.push({
        type: 'context_link',
        status: 'done',
        summary: 'Continued server-side interaction thread',
        detail: `previous_interaction_id: ${previousInteractionId}`,
      });
    }
    steps.push(...normalizeSteps(interaction));

    return {
      output,
      provider: 'gemini',
      model,
      interactionId: interaction?.id,
      steps,
    };
  }

  return {
    model,
    isConfigured,
    checkHealth,
    generate,
  };
}
