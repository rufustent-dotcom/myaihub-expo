import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { loadWorkspaceState, saveWorkspaceState } from '@/lib/storage';
import type { GenerateResponse, ProviderChoice, StudioTurn, ToneId, ToolId } from '@/lib/types';

interface WorkspaceContextValue {
  hydrated: boolean;
  tool: ToolId;
  tone: ToneId;
  provider: ProviderChoice;
  prompt: string;
  continueThread: boolean;
  activeInteractionId: string | null;
  latestResponse: GenerateResponse | null;
  turns: StudioTurn[];
  setTool: (tool: ToolId) => void;
  setTone: (tone: ToneId) => void;
  setProvider: (provider: ProviderChoice) => void;
  setPrompt: (prompt: string) => void;
  setContinueThread: (enabled: boolean) => void;
  setActiveInteractionId: (id: string | null) => void;
  prefillFromTemplate: (input: { tool: ToolId; tone: ToneId; prompt: string }) => void;
  recordTurn: (promptText: string, response: GenerateResponse) => void;
  resetThread: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [tool, setTool] = useState<ToolId>('ai-writer');
  const [tone, setTone] = useState<ToneId>('professional');
  const [provider, setProvider] = useState<ProviderChoice>('auto');
  const [prompt, setPrompt] = useState('');
  const [continueThread, setContinueThread] = useState(true);
  const [activeInteractionId, setActiveInteractionId] = useState<string | null>(null);
  const [latestResponse, setLatestResponse] = useState<GenerateResponse | null>(null);
  const [turns, setTurns] = useState<StudioTurn[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadWorkspaceState().then((saved) => {
      if (cancelled) return;
      if (saved) {
        if (saved.tool) setTool(saved.tool);
        if (saved.tone) setTone(saved.tone);
        if (saved.provider) setProvider(saved.provider);
        if (typeof saved.continueThread === 'boolean') setContinueThread(saved.continueThread);
        if (saved.activeInteractionId !== undefined) {
          setActiveInteractionId(saved.activeInteractionId);
        }
        if (saved.latestResponse !== undefined) {
          setLatestResponse(saved.latestResponse);
        }
        if (saved.turns) {
          setTurns(saved.turns);
        }
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveWorkspaceState({
      tool,
      tone,
      provider,
      continueThread,
      activeInteractionId,
      latestResponse,
      turns,
    });
  }, [hydrated, tool, tone, provider, continueThread, activeInteractionId, latestResponse, turns]);

  const prefillFromTemplate = useCallback(
    (input: { tool: ToolId; tone: ToneId; prompt: string }) => {
      setTool(input.tool);
      setTone(input.tone);
      setPrompt(input.prompt);
    },
    []
  );

  const recordTurn = useCallback((promptText: string, response: GenerateResponse) => {
    setLatestResponse(response);
    if (response.interactionId) {
      setActiveInteractionId(response.interactionId);
    }
    setTurns((prev) => {
      const turnNumber = prev.length + 1;
      const entry: StudioTurn = {
        id: response.interactionId || `turn_${turnNumber}_${Date.now()}`,
        turnNumber,
        timestamp: new Date().toLocaleTimeString(),
        tool: response.tool,
        tone: response.tone,
        prompt: promptText,
        response,
      };
      return [...prev, entry];
    });
  }, []);

  const resetThread = useCallback(() => {
    setActiveInteractionId(null);
    setLatestResponse(null);
    setTurns([]);
    setContinueThread(true);
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      hydrated,
      tool,
      tone,
      provider,
      prompt,
      continueThread,
      activeInteractionId,
      latestResponse,
      turns,
      setTool,
      setTone,
      setProvider,
      setPrompt,
      setContinueThread,
      setActiveInteractionId,
      prefillFromTemplate,
      recordTurn,
      resetThread,
    }),
    [
      hydrated,
      tool,
      tone,
      provider,
      prompt,
      continueThread,
      activeInteractionId,
      latestResponse,
      turns,
      prefillFromTemplate,
      recordTurn,
      resetThread,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
