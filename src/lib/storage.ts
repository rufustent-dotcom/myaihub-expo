import AsyncStorage from '@react-native-async-storage/async-storage';
import { PROVIDERS, TONES, TOOLS } from './templates';
import type { GenerateResponse, ProviderChoice, StudioTurn, ToneId, ToolId } from './types';

export const STORAGE_KEY = 'myaihub:workspace-state:v1';
export const MAX_STORED_TURNS = 50;

export interface PersistedWorkspaceState {
  tool: ToolId;
  tone: ToneId;
  provider: ProviderChoice;
  continueThread: boolean;
  activeInteractionId: string | null;
  latestResponse: GenerateResponse | null;
  turns: StudioTurn[];
}

const VALID_TOOLS = new Set<string>(TOOLS.map((t) => t.id));
const VALID_TONES = new Set<string>(TONES.map((t) => t.id));
const VALID_PROVIDERS = new Set<string>(PROVIDERS.map((p) => p.id));

function isValidResponse(value: unknown): value is GenerateResponse {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.output === 'string' &&
    typeof candidate.tool === 'string' &&
    typeof candidate.model === 'string' &&
    Array.isArray(candidate.steps)
  );
}

function isValidTurn(value: unknown): value is StudioTurn {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.turnNumber === 'number' &&
    typeof candidate.timestamp === 'string' &&
    typeof candidate.tool === 'string' &&
    typeof candidate.prompt === 'string' &&
    isValidResponse(candidate.response)
  );
}

export async function loadWorkspaceState(): Promise<Partial<PersistedWorkspaceState> | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const data = parsed as Record<string, unknown>;
    const result: Partial<PersistedWorkspaceState> = {};

    if (typeof data.tool === 'string' && VALID_TOOLS.has(data.tool)) {
      result.tool = data.tool as ToolId;
    }
    if (typeof data.tone === 'string' && VALID_TONES.has(data.tone)) {
      result.tone = data.tone as ToneId;
    }
    if (typeof data.provider === 'string' && VALID_PROVIDERS.has(data.provider)) {
      result.provider = data.provider as ProviderChoice;
    }
    if (typeof data.continueThread === 'boolean') {
      result.continueThread = data.continueThread;
    }
    if (data.activeInteractionId === null || typeof data.activeInteractionId === 'string') {
      result.activeInteractionId = data.activeInteractionId;
    }
    if (data.latestResponse === null || isValidResponse(data.latestResponse)) {
      result.latestResponse = data.latestResponse;
    }
    if (Array.isArray(data.turns)) {
      result.turns = data.turns.filter(isValidTurn).slice(-MAX_STORED_TURNS);
    }

    return result;
  } catch {
    return null;
  }
}

export async function saveWorkspaceState(state: PersistedWorkspaceState): Promise<void> {
  try {
    const payload: PersistedWorkspaceState = {
      ...state,
      turns: state.turns.slice(-MAX_STORED_TURNS),
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or platform unavailability errors
  }
}

export async function clearWorkspaceState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
