import { Button, Collapsible, Column, Host, Picker, Row, Spacer, Text as UIText } from '@expo/ui';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useWorkspace } from '@/context/WorkspaceContext';
import { generateCompletion } from '@/lib/api';
import { triggerError, triggerImpact, triggerSelection, triggerSuccess } from '@/lib/haptics';
import { PROVIDERS, TOOL_BY_ID, TOOLS } from '@/lib/templates';
import { useAppTheme } from '@/lib/theme';
import type { ProviderChoice, ToolId } from '@/lib/types';

export default function StudioScreen() {
  const theme = useAppTheme();
  const {
    hydrated,
    tool,
    tone,
    provider,
    activeInteractionId,
    turns,
    setTool,
    setProvider,
    recordTurn,
    resetThread,
  } = useWorkspace();

  const [previousIdInput, setPreviousIdInput] = useState(activeInteractionId ?? '');
  const [studioPrompt, setStudioPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [expandedTurnId, setExpandedTurnId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setPreviousIdInput(activeInteractionId ?? '');
  }, [activeInteractionId]);

  useEffect(() => {
    if (turns.length > 0 && !expandedTurnId) {
      setExpandedTurnId(turns[turns.length - 1].id);
    }
  }, [turns, expandedTurnId]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSendChainedTurn = useCallback(async () => {
    const trimmed = studioPrompt.trim();
    if (!trimmed) {
      setStudioError('Enter a follow-up prompt to append to the interaction chain.');
      await triggerError();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSending(true);
    setStudioError(null);
    setNotice(null);
    await triggerImpact();

    try {
      const response = await generateCompletion(
        {
          tool,
          tone,
          provider,
          prompt: trimmed,
          previousInteractionId: previousIdInput.trim() || undefined,
        },
        controller.signal
      );
      recordTurn(trimmed, response);
      setStudioPrompt('');
      setExpandedTurnId(response.interactionId ?? null);
      await triggerSuccess();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setStudioError('Turn canceled.');
      } else {
        setStudioError(error instanceof Error ? error.message : 'Failed to run studio turn.');
        await triggerError();
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setSending(false);
    }
  }, [studioPrompt, tool, tone, provider, previousIdInput, recordTurn]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
  }, []);

  const copyValue = useCallback(async (value: string, label: string) => {
    await Clipboard.setStringAsync(value);
    setNotice(`Copied ${label}.`);
    await triggerSelection();
    setTimeout(() => setNotice(null), 2000);
  }, []);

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
        Inspect multi-turn interaction chaining, override previous_interaction_id manually, and
        review observable execution steps from the bridge.
      </Text>

      {/* Active Chain Banner */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Active Chain</Text>
          <View style={[styles.pill, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.pillText, { color: theme.accent }]}>
              {turns.length} {turns.length === 1 ? 'turn' : 'turns'}
            </Text>
          </View>
        </View>
        <Text style={[styles.metaMono, { color: theme.muted }]}>
          Latest ID: {activeInteractionId ?? 'None'}
        </Text>
        <Text style={[styles.helperText, { color: theme.muted }]}>
          {hydrated
            ? 'Saved locally via AsyncStorage across restarts.'
            : 'Restoring saved history…'}
        </Text>

        <View style={[styles.pickerBlock, { borderTopColor: theme.border }]}>
          <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
            <Row alignment="center" spacing={12}>
              <UIText textStyle={{ ...uiInk, fontWeight: '600' }}>Tool</UIText>
              <Spacer flexible />
              <Picker
                accessibilityLabel="Studio tool picker"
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
              <UIText textStyle={{ ...uiInk, fontWeight: '600' }}>Provider</UIText>
              <Spacer flexible />
              <Picker
                accessibilityLabel="Studio provider picker"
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

        <View style={styles.buttonBar}>
          <Host matchContents>
            <Button
              variant="outlined"
              label="Reset Chain"
              disabled={turns.length === 0 && !activeInteractionId && !previousIdInput}
              onPress={() => {
                resetThread();
                setPreviousIdInput('');
                setExpandedTurnId(null);
                setStudioError(null);
                void triggerSelection();
              }}
            />
          </Host>
        </View>
      </View>

      {/* Chained Turn Composer */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Chained Turn Composer</Text>
        <Text style={[styles.fieldLabel, { color: theme.muted }]}>
          previous_interaction_id (optional manual override)
        </Text>
        <TextInput
          value={previousIdInput}
          onChangeText={setPreviousIdInput}
          placeholder="Leave blank to start a new thread"
          placeholderTextColor={theme.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.input,
            {
              color: theme.text,
              backgroundColor: theme.surfaceAlt,
              borderColor: theme.border,
              fontFamily: Platform.select({
                ios: 'Menlo',
                android: 'monospace',
                default: 'monospace',
              }),
            },
          ]}
        />

        <Text style={[styles.fieldLabel, { color: theme.muted }]}>Follow-up prompt</Text>
        <TextInput
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          value={studioPrompt}
          onChangeText={setStudioPrompt}
          placeholder="e.g., Shorten that draft into two bullet points and add a friendly sign-off."
          placeholderTextColor={theme.muted}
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
              label={sending ? 'Sending…' : 'Send Chained Turn'}
              disabled={sending}
              onPress={handleSendChainedTurn}
            />
          </Host>
          {sending ? (
            <Host matchContents>
              <Button variant="outlined" label="Cancel" onPress={handleCancel} />
            </Host>
          ) : null}
        </View>

        {sending ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={theme.accent} />
            <Text style={[styles.helperText, { color: theme.muted }]}>
              Executing interaction step timeline…
            </Text>
          </View>
        ) : null}

        {studioError ? (
          <View style={[styles.errorBanner, { backgroundColor: theme.dangerSoft }]}>
            <Text style={[styles.errorText, { color: theme.danger }]}>{studioError}</Text>
          </View>
        ) : null}

        {notice ? (
          <Text style={[styles.helperText, { color: theme.success }]}>{notice}</Text>
        ) : null}
      </View>

      {/* Observable Steps Timeline Inspector */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Steps Timeline Inspector</Text>

        {turns.length === 0 ? (
          <Text style={[styles.helperText, { color: theme.muted }]}>
            No interaction turns recorded yet. Run a prompt in Workspace or send a chained turn
            above to inspect routing decisions, context links, and model output steps.
          </Text>
        ) : (
          <View style={styles.timelineList}>
            {turns.map((turn) => {
              const isExpanded = expandedTurnId === turn.id;
              const toolLabel = TOOL_BY_ID[turn.tool]?.label || turn.tool;
              return (
                <View
                  key={turn.id}
                  style={[
                    styles.turnCard,
                    { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <Text style={[styles.turnTitle, { color: theme.text }]}>
                      Turn #{turn.turnNumber} · {toolLabel}
                    </Text>
                    <Text style={[styles.helperText, { color: theme.muted }]}>
                      {turn.timestamp}
                    </Text>
                  </View>

                  <View style={styles.badgeRow}>
                    <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
                      <Text style={[styles.pillText, { color: theme.text }]}>
                        {turn.response.provider}
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
                      <Text style={[styles.pillText, { color: theme.muted }]}>
                        {turn.response.model}
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
                      <Text style={[styles.pillText, { color: theme.muted }]}>
                        {turn.response.latencyMs} ms
                      </Text>
                    </View>
                  </View>

                  {turn.response.interactionId ? (
                    <Text selectable style={[styles.metaMono, { color: theme.accent }]}>
                      id: {turn.response.interactionId}
                    </Text>
                  ) : null}
                  {turn.response.previousInteractionId ? (
                    <Text selectable style={[styles.metaMono, { color: theme.muted }]}>
                      prev: {turn.response.previousInteractionId}
                    </Text>
                  ) : null}

                  <Text style={[styles.turnLabel, { color: theme.muted }]}>Prompt</Text>
                  <Text selectable style={[styles.turnBody, { color: theme.text }]}>
                    {turn.prompt}
                  </Text>

                  <Text style={[styles.turnLabel, { color: theme.muted }]}>Output</Text>
                  <Text selectable style={[styles.turnBody, { color: theme.text }]}>
                    {turn.response.output}
                  </Text>

                  <View style={styles.buttonBar}>
                    {turn.response.interactionId ? (
                      <Host matchContents>
                        <Button
                          variant="outlined"
                          label="Copy ID"
                          onPress={() =>
                            copyValue(turn.response.interactionId || '', 'interaction ID')
                          }
                        />
                      </Host>
                    ) : null}
                    <Host matchContents>
                      <Button
                        variant="text"
                        label="Copy Output"
                        onPress={() => copyValue(turn.response.output, 'output')}
                      />
                    </Host>
                  </View>

                  <View style={[styles.stepsBorder, { borderTopColor: theme.border }]}>
                    <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
                      <Collapsible
                        isOpen={isExpanded}
                        onOpenChange={(next) => {
                          setExpandedTurnId(next ? turn.id : null);
                          void triggerSelection();
                        }}
                        label={`Observable Steps (${turn.response.steps.length})`}
                        labelStyle={{
                          color: theme.text,
                          fontSize: 14,
                          fontWeight: '600',
                        }}
                      >
                        <Column spacing={6}>
                          {turn.response.steps.map((step, index) => (
                            <UIText
                              key={`${turn.id}_step_${index}`}
                              textStyle={{
                                color: theme.muted,
                                fontSize: 12,
                              }}
                            >
                              {`${index + 1}. [${step.type} · ${step.status}] ${step.summary}${
                                step.detail ? `\n   ${step.detail}` : ''
                              }`}
                            </UIText>
                          ))}
                        </Column>
                      </Collapsible>
                    </Host>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaMono: {
    fontSize: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  pickerBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  fullWidth: {
    width: '100%',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  textArea: {
    minHeight: 84,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 15,
    lineHeight: 20,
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
    fontWeight: '500',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  timelineList: {
    gap: 12,
  },
  turnCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  turnTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  turnLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingTop: 2,
  },
  turnBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  stepsBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
});
