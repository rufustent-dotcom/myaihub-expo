export type ToolId =
  | 'ai-writer'
  | 'marketing-assistant'
  | 'idea-generator'
  | 'reply-assistant';

export type ToneId = 'professional' | 'friendly' | 'concise' | 'persuasive';

export type ProviderChoice = 'auto' | 'litert' | 'gemini' | 'mock';

export type ResolvedProvider = 'litert' | 'gemini' | 'mock';

export interface ToolDefinition {
  id: ToolId;
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
}

export interface StarterTemplate {
  id: string;
  tool: ToolId;
  tone: ToneId;
  title: string;
  summary: string;
  prompt: string;
}

export interface ExecutionStep {
  type: string;
  status: string;
  summary: string;
  detail?: string;
}

export interface ProviderHealth {
  configured: boolean;
  reachable: boolean;
  model: string;
  baseUrl?: string;
  models?: string[];
  storedInteractions?: number;
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  host: string;
  port: number;
  activeProvider: ResolvedProvider;
  providers: {
    litert: ProviderHealth;
    gemini: ProviderHealth;
    mock: ProviderHealth;
  };
}

export interface GenerateRequest {
  tool: ToolId;
  prompt: string;
  tone?: ToneId;
  provider?: ProviderChoice;
  previousInteractionId?: string;
}

export interface GenerateResponse {
  output: string;
  tool: ToolId;
  tone: ToneId;
  provider: ResolvedProvider;
  model: string;
  interactionId?: string;
  previousInteractionId: string | null;
  latencyMs: number;
  steps: ExecutionStep[];
}

export interface StudioTurn {
  id: string;
  turnNumber: number;
  timestamp: string;
  tool: ToolId;
  tone: ToneId;
  prompt: string;
  response: GenerateResponse;
}
