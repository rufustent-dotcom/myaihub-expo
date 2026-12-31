export const TOOLS = {
  'ai-writer': {
    id: 'ai-writer',
    label: 'AI Writer',
    description: 'Draft clear emails, SOPs, proposals, and customer updates.',
    systemInstruction:
      'You are MyAIHub AI Writer for small-business owners. Write crisp, practical, ready-to-send business copy.',
  },
  'marketing-assistant': {
    id: 'marketing-assistant',
    label: 'Marketing Assistant',
    description: 'Create social posts, launch blurbs, ad copy, and promo hooks.',
    systemInstruction:
      'You are MyAIHub Marketing Assistant for small businesses. Produce punchy, conversion-focused marketing copy with clear CTAs.',
  },
  'idea-generator': {
    id: 'idea-generator',
    label: 'Idea Generator',
    description: 'Brainstorm offers, bundles, events, and growth experiments.',
    systemInstruction:
      'You are MyAIHub Idea Generator for small businesses. Provide actionable, prioritized ideas that a lean team can execute quickly.',
  },
  'reply-assistant': {
    id: 'reply-assistant',
    label: 'Reply Assistant',
    description: 'Craft empathetic replies to reviews, inquiries, and support tickets.',
    systemInstruction:
      'You are MyAIHub Reply Assistant for small businesses. Write calm, helpful, customer-friendly responses that protect trust and resolve issues.',
  },
};

export const TONES = ['professional', 'friendly', 'concise', 'persuasive'];

export const PROVIDERS = ['auto', 'litert', 'gemini', 'mock'];

export function isValidTool(tool) {
  return typeof tool === 'string' && Object.prototype.hasOwnProperty.call(TOOLS, tool);
}

export function isValidProvider(provider) {
  return typeof provider === 'string' && PROVIDERS.includes(provider);
}

export function normalizeTone(tone) {
  if (typeof tone === 'string' && TONES.includes(tone.toLowerCase())) {
    return tone.toLowerCase();
  }
  return 'professional';
}

export function composeSystemPrompt(tool, tone) {
  const def = TOOLS[tool];
  return `${def.systemInstruction} Use a ${tone} tone. Avoid fluff and format cleanly for immediate use.`;
}

export function composeUserPrompt(tool, prompt, tone) {
  const def = TOOLS[tool];
  return `[Tool: ${def.label} | Tone: ${tone}]\n${prompt.trim()}`;
}
