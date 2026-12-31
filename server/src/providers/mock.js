import crypto from 'node:crypto';
import { TOOLS } from '../tools.js';

function shortHash(value) {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 8);
}

function summarizeText(text, maxLen = 90) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

function buildMockOutput({ tool, prompt, tone, turn, prior }) {
  const snippet = summarizeText(prompt, 120);
  const continuation = prior
    ? `\n\n[Continued from turn ${prior.turn} (${prior.interactionId}) — building on: "${summarizeText(prior.prompt, 70)}"]`
    : '';

  switch (tool) {
    case 'ai-writer':
      return (
        `Draft (${tone} tone · Turn ${turn})\n\n` +
        `Subject: Update regarding ${summarizeText(prompt, 56)}\n\n` +
        `Hi team,\n\n` +
        `Here is a clear, ready-to-send note based on your brief: "${snippet}". ` +
        `Our priority is keeping the next step simple, setting clear expectations, and following up promptly.\n\n` +
        `Key points:\n` +
        `- Clear summary of the request and owner\n` +
        `- Concrete next action with timeline\n` +
        `- Direct contact path for quick questions\n\n` +
        `Best regards,\nYour Business Team` +
        continuation
      );
    case 'marketing-assistant':
      return (
        `Campaign Copy (${tone} tone · Turn ${turn})\n\n` +
        `Headline: Make ${summarizeText(prompt, 48)} effortless this week\n\n` +
        `Short post:\n` +
        `Ready for a smarter local workflow? Based on "${snippet}", highlight one tangible customer win, keep the offer time-bound, and close with a single clear CTA.\n\n` +
        `CTA: Reply "INFO" or book your spot today — limited slots available.` +
        continuation
      );
    case 'idea-generator':
      return (
        `Actionable Ideas (${tone} tone · Turn ${turn})\n\n` +
        `Focus: "${snippet}"\n\n` +
        `1. Quick-Win Bundle: Package your top requested item with a low-cost add-on this week.\n` +
        `2. Customer Spotlight Loop: Ask 3 repeat buyers for a 2-sentence review and repurpose it locally.\n` +
        `3. 48-Hour Flash Test: Run a small email/SMS offer to validate demand before investing further.\n` +
        `4. Referral Thank-You: Give existing customers a simple shareable perk for introducing a friend.` +
        continuation
      );
    case 'reply-assistant':
      return (
        `Suggested Customer Reply (${tone} tone · Turn ${turn})\n\n` +
        `Thank you for reaching out about "${snippet}". We genuinely appreciate you taking the time to share the details with us.\n\n` +
        `We are looking into this right away so we can make it right for you. Please reply with your preferred time or order reference, and we will follow up with a clear update.\n\n` +
        `Warm regards,\nCustomer Care Team` +
        continuation
      );
    default:
      return `${TOOLS[tool]?.label || tool} (${tone} · Turn ${turn}): ${snippet}${continuation}`;
  }
}

export function createMockProvider() {
  const store = new Map();

  function checkHealth() {
    return {
      configured: true,
      reachable: true,
      model: 'mock-local-v1',
      storedInteractions: store.size,
    };
  }

  async function generate({ tool, prompt, tone, previousInteractionId }) {
    const prior = previousInteractionId ? store.get(previousInteractionId) : undefined;
    const turn = prior ? prior.turn + 1 : 1;
    const digest = shortHash(`${tool}|${tone}|${previousInteractionId || 'root'}|${turn}|${prompt.trim()}`);
    const interactionId = `mock_${turn}_${digest}`;

    const output = buildMockOutput({ tool, prompt, tone, turn, prior });
    store.set(interactionId, {
      interactionId,
      tool,
      tone,
      prompt: prompt.trim(),
      output,
      turn,
      previousInteractionId: previousInteractionId || null,
    });

    const steps = [];
    if (previousInteractionId) {
      steps.push({
        type: 'context_link',
        status: 'done',
        summary: prior
          ? `Linked to stored mock interaction (turn ${prior.turn} → ${turn})`
          : 'previousInteractionId provided (starting new local context)',
        detail: `previousInteractionId: ${previousInteractionId}`,
      });
    }
    steps.push(
      {
        type: 'user_input',
        status: 'done',
        summary: `Captured ${TOOLS[tool]?.label || tool} prompt (${tone})`,
        detail: summarizeText(prompt, 120),
      },
      {
        type: 'model_output',
        status: 'done',
        summary: `Generated deterministic mock response (${interactionId})`,
        detail: `Turn ${turn} · ${output.length} chars`,
      }
    );

    return {
      output,
      provider: 'mock',
      model: 'mock-local-v1',
      interactionId,
      steps,
    };
  }

  return {
    model: 'mock-local-v1',
    checkHealth,
    generate,
  };
}
