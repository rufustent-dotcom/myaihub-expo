import { Button, Host, Picker, Row, Spacer, Switch, Text as UIText } from '@expo/ui';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useWorkspace } from '@/context/WorkspaceContext';
import {
  fetchBridgeHealth,
  generateCompletion,
  getApiBaseUrl,
  getNetworkingHint,
} from '@/lib/api';
import { triggerError, triggerImpact, triggerSelection, triggerSuccess } from '@/lib/haptics';
import { PROVIDERS, TOOL_BY_ID, TONES, TOOLS } from '@/lib/templates';
import { useAppTheme } from '@/lib/theme';
import type { HealthResponse, ProviderChoice, ToneId, ToolId } from '@/lib/types';

function providerLabel(provider: string): string {
  switch (provider) {
    case 'litert':
      return 'LiteRT-LM';
    case 'gemini':
      return 'Gemini Interactions';
    case 'mock':
      return 'Mock Fallback';
    default:
      return provider;
  }
}

export default function HomeScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const {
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
    recordTurn,
    resetThread,
  } = useWorkspace();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const apiBaseUrl = getApiBaseUrl();
  const activeTool = TOOL_BY_ID[tool];

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await fetchBridgeHealth();
      setHealth(data);
    } catch (error) {
      setHealth(null);
      setHealthError(
        error instanceof Error ? error.message : 'Unable to reach MyAIHub bridge server.'
      );
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadHealth]);

  const handleGenerate = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setGenerateError('Enter a prompt describing what you need help with.');
      await triggerError();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setGenerating(true);
    setGenerateError(null);
    setCopiedNotice(null);
    await triggerImpact();

    try {
      const response = await generateCompletion(
        {
          tool,
          tone,
          provider,
          prompt: trimmed,
          previousInteractionId:
            continueThread && activeInteractionId ? activeInteractionId : undefined,
        },
        controller.signal
      );
      recordTurn(trimmed, response);
      await triggerSuccess();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setGenerateError('Generation canceled.');
      } else {
        setGenerateError(
          error instanceof Error ? error.message : 'Failed to generate completion.'
        );
        await triggerError();
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setGenerating(false);
    }
  }, [prompt, tool, tone, provider, continueThread, activeInteractionId, recordTurn]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setGenerating(false);
  }, []);

  const handleCopyOutput = useCallback(async () => {
    if (!latestResponse?.output) return;
    await Clipboard.setStringAsync(latestResponse.output);
    setCopiedNotice('Copied to clipboard.');
    await triggerSelection();
    setTimeout(() => setCopiedNotice(null), 2000);
  }, [latestResponse]);

  const handleShareOutput = useCallback(async () => {
    if (!latestResponse?.output || Platform.OS === 'web') return;
    try {
      await Share.share({
        message: latestResponse.output,
        title: `MyAIHub — ${activeTool.label}`,
      });
    } catch {
      // Ignore user-cancelled share sheet
    }
  }, [latestResponse, activeTool.label]);

  const statusBadge = (() => {
    if (healthLoading) {
      return {
        label: 'Checking Bridge…',
        fg: theme.accent,
        bg: theme.accentSoft,
      };
    }
    if (!health) {
      return {
        label: 'Bridge Offline',
        fg: theme.danger,
        bg: theme.dangerSoft,
      };
    }
    if (health.activeProvider === 'litert') {
      return {
        label: 'LiteRT-LM Ready',
        fg: theme.success,
        bg: theme.successSoft,
      };
    }
    if (health.activeProvider === 'gemini') {
      return {
        label: 'Gemini Ready',
        fg: theme.accent,
        bg: theme.accentSoft,
      };
    }
    return {
      label: 'Mock Fallback',
      fg: theme.warning,
      bg: theme.warningSoft,
    };
  })();

  const uiInk = { color: theme.text };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.subtitle, { color: theme.muted }]}>
        Practical AI tools for small-business workflows — powered by local LiteRT-LM, Gemini
        Interactions API, or offline mock fallback.
      </Text>

      {/* Bridge Status Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Bridge Status</Text>
          <View style={[styles.pill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[styles.pillText, { color: statusBadge.fg }]}>{statusBadge.label}</Text>
          </View>
        </View>
        <Text style={[styles.metaMono, { color: theme.text }]}>{apiBaseUrl}</Text>
        <Text style={[styles.helperText, { color: theme.muted }]}>{getNetworkingHint()}</Text>
        {healthError ? (
          <Text style={[styles.inlineError, { color: theme.danger }]}>{healthError}</Text>
        ) : null}
        <View style={styles.hostActionRow}>
          <Host matchContents>
            <Button
              variant="outlined"
              label={healthLoading ? 'Checking…' : 'Refresh Status'}
              disabled={healthLoading}
              onPress={loadHealth}
            />
          </Host>
        </View>
      </View>

      {/* Tool / Tone / Provider Controls Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Tool Configuration</Text>
        <Text style={[styles.helperText, { color: theme.muted }]}>{activeTool.description}</Text>

        <View style={[styles.pickerBlock, { borderTopColor: theme.border }]}>
          <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
            <Row alignment="center" spacing={12}>
              <UIText textStyle={{ ...uiInk, fontWeight: '600' }}>Tool</UIText>
              <Spacer flexible />
              <Picker
                accessibilityLabel="Select AI tool"
                selectedValue={tool}
                onValueChange={(value) => {
                  setTool(value as ToolId);
                  void triggerSelection();
                }}
              >
                {TOOLS.map((item) => (
                  <Picker.Item key={item.id} label={item.label} value={item.id} />
                ))}
              </Picker>
            </Row>
          </Host>
        </View>

        <View style={[styles.pickerBlock, { borderTopColor: theme.border }]}>
          <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
            <Row alignment="center" spacing={12}>
              <UIText textStyle={{ ...uiInk, fontWeight: '600' }}>Tone</UIText>
              <Spacer flexible />
              <Picker
                accessibilityLabel="Select tone"
                selectedValue={tone}
                onValueChange={(value) => {
                  setTone(value as ToneId);
                  void triggerSelection();
                }}
              >
                {TONES.map((item) => (
                  <Picker.Item key={item.id} label={item.label} value={item.id} />
                ))}
              </Picker>
            </Row>
          </Host>
        </View>

        <View style={[styles.pickerBlock, { borderTopColor: theme.border }]}>
          <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
            <Row alignment="center" spacing={12}>
              <UIText textStyle={{ ...uiInk, fontWeight: '600' }}>Provider</UIText>
              <Spacer flexible />
              <Picker
                accessibilityLabel="Select provider override"
                selectedValue={provider}
                onValueChange={(value) => {
                  setProvider(value as ProviderChoice);
                  void triggerSelection();
                }}
              >
                {PROVIDERS.map((item) => (
                  <Picker.Item key={item.id} label={item.label} value={item.id} />
                ))}
              </Picker>
            </Row>
          </Host>
        </View>
        <Text style={[styles.helperText, { color: theme.muted }]}>
          Auto tries LiteRT-LM → Gemini Interactions → Mock Fallback.
        </Text>
      </View>

      {/* Prompt Composer Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Prompt</Text>
        <TextInput
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          value={prompt}
          onChangeText={setPrompt}
          placeholder={activeTool.placeholder}
          placeholderTextColor={theme.muted}
          accessibilityLabel="Prompt input"
          style={[
            styles.textArea,
            {
              color: theme.text,
              backgroundColor: theme.surfaceAlt,
              borderColor: theme.border,
            },
          ]}
        />

        <View style={styles.buttonBar}>
          <Host matchContents>
            <Button
              variant="filled"
              label={generating ? 'Generating…' : `Run ${activeTool.shortLabel}`}
              disabled={generating}
              onPress={handleGenerate}
            />
          </Host>

          {generating ? (
            <Host matchContents>
              <Button variant="outlined" label="Cancel" onPress={handleCancel} />
            </Host>
          ) : (
            <Host matchContents>
              <Button
                variant="text"
                label="Clear"
                disabled={!prompt && !generateError}
                onPress={() => {
                  setPrompt('');
                  setGenerateError(null);
                  void triggerSelection();
                }}
              />
            </Host>
          )}
        </View>

        {generating ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={theme.accent} />
            <Text style={[styles.helperText, { color: theme.muted }]}>
              Calling {apiBaseUrl}/api/generate…
            </Text>
          </View>
        ) : null}

        {generateError ? (
          <View style={[styles.errorBanner, { backgroundColor: theme.dangerSoft }]}>
            <Text style={[styles.errorText, { color: theme.danger }]}>{generateError}</Text>
          </View>
        ) : null}
      </View>

      {/* Folded Multi-Turn Thread Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Multi-Turn Thread</Text>
        <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
          <Switch
            label="Continue thread with previous_interaction_id"
            value={continueThread}
            onValueChange={(next) => {
              setContinueThread(next);
              void triggerSelection();
            }}
          />
        </Host>
        <Text style={[styles.metaMono, { color: theme.muted }]}>
          Active ID: {activeInteractionId ?? 'None yet (starts a new thread)'}
        </Text>
        <Text style={[styles.helperText, { color: theme.muted }]}>
          {hydrated
            ? `History saved locally (AsyncStorage) · ${turns.length} ${turns.length === 1 ? 'turn' : 'turns'}`
            : 'Restoring saved history…'}
        </Text>

        <View style={styles.buttonBar}>
          <Host matchContents>
            <Button
              variant="outlined"
              label="New Thread"
              disabled={!activeInteractionId && turns.length === 0}
              onPress={() => {
                resetThread();
                setCopiedNotice(null);
                void triggerSelection();
              }}
            />
          </Host>
          <Host matchContents>
            <Button
              variant="text"
              label="Inspect in Studio"
              onPress={() => {
                void triggerSelection();
                router.navigate('/studio');
              }}
            />
          </Host>
        </View>
      </View>

      {/* Output Result Card */}
      {latestResponse ? (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Output</Text>
            <Text style={[styles.helperText, { color: theme.muted }]}>
              {latestResponse.latencyMs} ms
            </Text>
          </View>

          <View style={styles.badgeRow}>
            <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
              <Text style={[styles.pillText, { color: theme.text }]}>
                {providerLabel(latestResponse.provider)}
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
              <Text style={[styles.pillText, { color: theme.muted }]}>
                {latestResponse.model}
              </Text>
            </View>
            {latestResponse.interactionId ? (
              <View style={[styles.pill, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.pillText, { color: theme.accent }]}>
                  {latestResponse.interactionId}
                </Text>
              </View>
            ) : null}
          </View>

          <Text selectable style={[styles.outputText, { color: theme.text }]}>
            {latestResponse.output}
          </Text>

          <View style={styles.buttonBar}>
            <Host matchContents>
              <Button variant="outlined" label="Copy" onPress={handleCopyOutput} />
            </Host>
            {Platform.OS !== 'web' ? (
              <Host matchContents>
                <Button variant="outlined" label="Share" onPress={handleShareOutput} />
              </Host>
            ) : null}
          </View>
          {copiedNotice ? (
            <Text style={[styles.helperText, { color: theme.success }]}>{copiedNotice}</Text>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaMono: {
    fontSize: 13,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  inlineError: {
    fontSize: 13,
    fontWeight: '500',
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pickerBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  fullWidth: {
    width: '100%',
  },
  hostActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textArea: {
    minHeight: 104,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 15,
    lineHeight: 21,
  },
  buttonBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBanner: {
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  outputText: {
    fontSize: 15,
    lineHeight: 22,
  },
});
