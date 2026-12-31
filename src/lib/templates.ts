import type { ProviderChoice, StarterTemplate, ToneId, ToolDefinition, ToolId } from './types';

export const TOOLS: ToolDefinition[] = [
  {
    id: 'ai-writer',
    label: 'AI Writer',
    shortLabel: 'Writer',
    description: 'Draft clear emails, SOPs, proposals, and customer updates.',
    placeholder: 'e.g., Write a brief email announcing our extended Saturday hours starting next week.',
  },
  {
    id: 'marketing-assistant',
    label: 'Marketing Assistant',
    shortLabel: 'Marketing',
    description: 'Create social posts, launch blurbs, ad copy, and promo hooks.',
    placeholder: 'e.g., Draft an Instagram caption promoting our 20% spring tune-up offer.',
  },
  {
    id: 'idea-generator',
    label: 'Idea Generator',
    shortLabel: 'Ideas',
    description: 'Brainstorm offers, bundles, events, and growth experiments.',
    placeholder: 'e.g., Suggest 4 low-cost weekend events to bring foot traffic to our bakery.',
  },
  {
    id: 'reply-assistant',
    label: 'Reply Assistant',
    shortLabel: 'Reply',
    description: 'Craft empathetic replies to reviews, inquiries, and support tickets.',
    placeholder: 'e.g., Reply to a 3-star review noting slow checkout during Saturday rush.',
  },
];

export const TOOL_BY_ID: Record<ToolId, ToolDefinition> = TOOLS.reduce(
  (acc, tool) => {
    acc[tool.id] = tool;
    return acc;
  },
  {} as Record<ToolId, ToolDefinition>
);

export const TONES: { id: ToneId; label: string }[] = [
  { id: 'professional', label: 'Professional' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'concise', label: 'Concise' },
  { id: 'persuasive', label: 'Persuasive' },
];

export const PROVIDERS: { id: ProviderChoice; label: string }[] = [
  { id: 'auto', label: 'Auto (Fallback)' },
  { id: 'litert', label: 'LiteRT-LM (Local)' },
  { id: 'gemini', label: 'Gemini Interactions' },
  { id: 'mock', label: 'Mock Fallback' },
];

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'writer-hours',
    tool: 'ai-writer',
    tone: 'friendly',
    title: 'Holiday Hours Update',
    summary: 'Quick customer announcement with clear dates and online ordering info.',
    prompt:
      'Write a short customer email letting regulars know we are open 9 AM–2 PM on New Year’s Eve and closed New Year’s Day, with online gift cards still available.',
  },
  {
    id: 'writer-proposal',
    tool: 'ai-writer',
    tone: 'professional',
    title: 'Service Quote Follow-Up',
    summary: 'Polite nudge checking in on a pending small-business estimate.',
    prompt:
      'Draft a concise follow-up email to a local office manager checking whether they have questions about our monthly coffee delivery proposal sent last Tuesday.',
  },
  {
    id: 'marketing-launch',
    tool: 'marketing-assistant',
    tone: 'persuasive',
    title: 'New Bundle Launch Post',
    summary: 'Punchy local promo with urgency and one clear call to action.',
    prompt:
      'Create a short social post and headline announcing our new "Morning Rush Bundle" (coffee + warm pastry for $8) available weekdays from 7 AM to 10 AM.',
  },
  {
    id: 'marketing-sms',
    tool: 'marketing-assistant',
    tone: 'concise',
    title: '48-Hour SMS Flash Offer',
    summary: 'Brief text-message promo under 280 characters for repeat buyers.',
    prompt:
      'Write a short SMS message inviting VIP subscribers to claim 15% off any haircut booked before Friday evening.',
  },
  {
    id: 'ideas-slow-tuesday',
    tool: 'idea-generator',
    tone: 'friendly',
    title: 'Boost Slow Weekday Traffic',
    summary: 'Practical, low-budget promos to lift Tuesday/Wednesday sales.',
    prompt:
      'Brainstorm 4 low-cost promotions to increase foot traffic on slow Tuesday afternoons for a neighborhood bookstore and cafe.',
  },
  {
    id: 'ideas-referrals',
    tool: 'idea-generator',
    tone: 'professional',
    title: 'Customer Referral Loop',
    summary: 'Simple word-of-mouth campaigns that fit a lean team.',
    prompt:
      'Generate practical referral program ideas for a family-owned lawn care service with 120 active residential customers.',
  },
  {
    id: 'reply-review',
    tool: 'reply-assistant',
    tone: 'friendly',
    title: 'Warm Reply to Mixed Review',
    summary: 'Acknowledge wait time, thank the reviewer, and invite them back.',
    prompt:
      'Write a calm, empathetic reply to a 3-star Google review saying our sandwiches tasted great, though the Saturday lunch line took 20 minutes.',
  },
  {
    id: 'reply-delay',
    tool: 'reply-assistant',
    tone: 'professional',
    title: 'Shipping Delay Apology',
    summary: 'De-escalate a late order inquiry and offer a clear next step.',
    prompt:
      'Draft a customer support reply to someone whose custom gift box is delayed by 2 days with the carrier, offering proactive tracking updates and a $10 credit.',
  },
];
