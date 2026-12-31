import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { createGeminiProvider } from '../src/providers/gemini.js';
import { createLitertProvider } from '../src/providers/litert.js';

async function startTestServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('GET /api/health returns bridge metadata and provider statuses', async () => {
  const unreachableLitert = createLitertProvider({
    baseUrl: 'http://127.0.0.1:1',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const app = createApp({ litert: unreachableLitert, geminiApiKey: '' });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.service, 'myaihub-bridge');
    assert.equal(data.activeProvider, 'mock');
    assert.equal(data.providers.litert.reachable, false);
    assert.equal(data.providers.gemini.configured, false);
    assert.equal(data.providers.mock.reachable, true);
  } finally {
    await close();
  }
});

test('POST /api/generate validates tool, prompt, and provider', async () => {
  const app = createApp({ geminiApiKey: '' });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const badTool = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'unknown-tool', prompt: 'Hello' }),
    });
    assert.equal(badTool.status, 400);

    const blankPrompt = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'ai-writer', prompt: '   ' }),
    });
    assert.equal(blankPrompt.status, 400);

    const badProvider = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'ai-writer', prompt: 'Hello', provider: 'invalid' }),
    });
    assert.equal(badProvider.status, 400);
  } finally {
    await close();
  }
});

test('LiteRT-LM adapter sends OpenAI-compatible payload to /v1/chat/completions', async () => {
  const calls = [];
  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
    if (url.endsWith('/v1/models')) {
      return new Response(JSON.stringify({ data: [{ id: 'gemma4-12b' }] }), { status: 200 });
    }
    if (url.endsWith('/v1/chat/completions')) {
      return new Response(
        JSON.stringify({
          model: 'gemma4-12b',
          choices: [{ message: { content: 'Local Gemma 4 draft ready.' } }],
        }),
        { status: 200 }
      );
    }
    return new Response('Not found', { status: 404 });
  };

  const litert = createLitertProvider({
    baseUrl: 'http://127.0.0.1:9379',
    model: 'gemma4-12b',
    fetchImpl: fakeFetch,
  });

  const app = createApp({ litert, geminiApiKey: '' });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'ai-writer',
        tone: 'concise',
        prompt: 'Write a quick holiday closure note.',
        provider: 'auto',
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.provider, 'litert');
    assert.equal(data.model, 'gemma4-12b');
    assert.equal(data.output, 'Local Gemma 4 draft ready.');
    assert.ok(Array.isArray(data.steps) && data.steps.length >= 3);

    const completionCall = calls.find((c) => c.url === 'http://127.0.0.1:9379/v1/chat/completions');
    assert.ok(completionCall);
    assert.equal(completionCall.method, 'POST');
    assert.equal(completionCall.body.model, 'gemma4-12b');
    assert.equal(completionCall.body.messages.length, 2);
  } finally {
    await close();
  }
});

test('auto routing falls back to Gemini Interactions API with previous_interaction_id', async () => {
  const unreachableLitert = createLitertProvider({
    baseUrl: 'http://127.0.0.1:1',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });

  const receivedParams = [];
  const fakeGeminiClient = {
    interactions: {
      create: async (params) => {
        receivedParams.push(params);
        return {
          id: 'int_gemini_2',
          status: 'completed',
          output_text: 'Cloud Gemini follow-up response.',
          steps: [
            {
              type: 'user_input',
              status: 'done',
              content: [{ type: 'text', text: params.input }],
            },
            {
              type: 'model_output',
              status: 'done',
              content: [{ type: 'text', text: 'Cloud Gemini follow-up response.' }],
            },
          ],
        };
      },
    },
  };

  const gemini = createGeminiProvider({ client: fakeGeminiClient, model: 'gemini-2.5-flash' });
  const app = createApp({ litert: unreachableLitert, gemini });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'marketing-assistant',
        prompt: 'Shorten that headline for SMS.',
        previousInteractionId: 'int_gemini_1',
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.provider, 'gemini');
    assert.equal(data.interactionId, 'int_gemini_2');
    assert.equal(data.previousInteractionId, 'int_gemini_1');
    assert.equal(data.output, 'Cloud Gemini follow-up response.');
    assert.equal(receivedParams.length, 1);
    assert.equal(receivedParams[0].previous_interaction_id, 'int_gemini_1');
    assert.equal(receivedParams[0].store, undefined);
    assert.ok(data.steps.some((step) => step.type === 'provider_fallback'));
    assert.ok(data.steps.some((step) => step.type === 'context_link'));
  } finally {
    await close();
  }
});

test('mock fallback supports all 4 tools and chains multi-turn interaction IDs', async () => {
  const unreachableLitert = createLitertProvider({
    baseUrl: 'http://127.0.0.1:1',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const app = createApp({ litert: unreachableLitert, geminiApiKey: '' });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const tools = ['ai-writer', 'marketing-assistant', 'idea-generator', 'reply-assistant'];
    for (const tool of tools) {
      const res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, prompt: `Test prompt for ${tool}` }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.provider, 'mock');
      assert.equal(data.tool, tool);
      assert.match(data.interactionId, /^mock_1_[a-f0-9]{8}$/);
      assert.ok(data.output.length > 20);
      assert.ok(Array.isArray(data.steps) && data.steps.length >= 2);
    }

    const turn1Res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'reply-assistant',
        prompt: 'Customer asked for a refund on delayed coffee order.',
        provider: 'mock',
      }),
    });
    const turn1 = await turn1Res.json();
    assert.match(turn1.interactionId, /^mock_1_[a-f0-9]{8}$/);

    const turn2Res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'reply-assistant',
        prompt: 'Make it warmer and offer a 15% discount code.',
        provider: 'mock',
        previousInteractionId: turn1.interactionId,
      }),
    });
    const turn2 = await turn2Res.json();
    assert.match(turn2.interactionId, /^mock_2_[a-f0-9]{8}$/);
    assert.equal(turn2.previousInteractionId, turn1.interactionId);
    assert.ok(turn2.output.includes(turn1.interactionId));
    assert.ok(turn2.steps.some((s) => s.type === 'context_link'));
  } finally {
    await close();
  }
});

test('explicit provider overrides return 503 when unavailable or unconfigured', async () => {
  const unreachableLitert = createLitertProvider({
    baseUrl: 'http://127.0.0.1:1',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const app = createApp({ litert: unreachableLitert, geminiApiKey: '' });
  const { baseUrl, close } = await startTestServer(app);
  try {
    const litertRes = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'idea-generator',
        prompt: 'Weekend pop-up ideas',
        provider: 'litert',
      }),
    });
    assert.equal(litertRes.status, 503);
    const litertErr = await litertRes.json();
    assert.equal(litertErr.provider, 'litert');

    const geminiRes = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'idea-generator',
        prompt: 'Weekend pop-up ideas',
        provider: 'gemini',
      }),
    });
    assert.equal(geminiRes.status, 503);
    const geminiErr = await geminiRes.json();
    assert.equal(geminiErr.provider, 'gemini');
  } finally {
    await close();
  }
});
