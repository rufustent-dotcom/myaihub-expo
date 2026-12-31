import { Button, Collapsible, Column, Host, Text as UIText } from '@expo/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWorkspace } from '@/context/WorkspaceContext';
import { triggerSelection } from '@/lib/haptics';
import { STARTER_TEMPLATES, TOOLS } from '@/lib/templates';
import { useAppTheme } from '@/lib/theme';
import type { ToolId } from '@/lib/types';

export default function ExploreScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const { prefillFromTemplate } = useWorkspace();

  const [openTool, setOpenTool] = useState<ToolId | null>('ai-writer');
  const [setupOpen, setSetupOpen] = useState(true);

  const labelStyle = {
    color: theme.text,
    fontSize: 16,
    fontWeight: '600' as const,
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.subtitle, { color: theme.muted }]}>
        Tap any small-business starter template to prefill the Workspace tab with the matching tool,
        tone, and prompt.
      </Text>

      {/* Starter Templates grouped by tool */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>Starter Prompt Templates</Text>

        {TOOLS.map((toolDef) => {
          const templates = STARTER_TEMPLATES.filter((t) => t.tool === toolDef.id);
          const isOpen = openTool === toolDef.id;
          return (
            <View
              key={toolDef.id}
              style={[styles.sectionBorder, { borderTopColor: theme.border }]}
            >
              <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
                <Collapsible
                  isOpen={isOpen}
                  onOpenChange={(next) => {
                    setOpenTool(next ? toolDef.id : null);
                    void triggerSelection();
                  }}
                  label={`${toolDef.label} (${templates.length})`}
                  labelStyle={labelStyle}
                >
                  <Column spacing={10}>
                    <UIText textStyle={{ color: theme.muted, fontSize: 13 }}>
                      {toolDef.description}
                    </UIText>
                  </Column>
                </Collapsible>
              </Host>

              {isOpen ? (
                <View style={styles.templateList}>
                  {templates.map((tpl) => (
                    <View
                      key={tpl.id}
                      style={[
                        styles.templateCard,
                        {
                          backgroundColor: theme.surfaceAlt,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <View style={styles.templateHeader}>
                        <Text style={[styles.templateTitle, { color: theme.text }]}>
                          {tpl.title}
                        </Text>
                        <View style={[styles.pill, { backgroundColor: theme.badgeBg }]}>
                          <Text style={[styles.pillText, { color: theme.muted }]}>{tpl.tone}</Text>
                        </View>
                      </View>
                      <Text style={[styles.templateSummary, { color: theme.muted }]}>
                        {tpl.summary}
                      </Text>
                      <Text style={[styles.templatePrompt, { color: theme.text }]}>
                        “{tpl.prompt}”
                      </Text>
                      <View style={styles.actionRow}>
                        <Host matchContents>
                          <Button
                            variant="filled"
                            label="Use in Workspace"
                            onPress={() => {
                              void triggerSelection();
                              prefillFromTemplate({
                                tool: tpl.tool,
                                tone: tpl.tone,
                                prompt: tpl.prompt,
                              });
                              router.navigate('/');
                            }}
                          />
                        </Host>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Bridge & Device Setup Guide */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
          <Collapsible
            isOpen={setupOpen}
            onOpenChange={(next) => {
              setSetupOpen(next);
              void triggerSelection();
            }}
            label="Bridge & Device Setup Guide"
            labelStyle={labelStyle}
          >
            <Column spacing={8}>
              <UIText textStyle={{ color: theme.muted, fontSize: 13 }}>
                Configure local LiteRT-LM, cloud Gemini Interactions API, or offline mock mode.
              </UIText>
            </Column>
          </Collapsible>
        </Host>

        {setupOpen ? (
          <View style={styles.guideBody}>
            <View style={styles.guideStep}>
              <Text style={[styles.guideTitle, { color: theme.text }]}>
                1. Start the Local Express Bridge (:8790)
              </Text>
              <Text selectable style={[styles.codeBlock, { backgroundColor: theme.surfaceAlt, color: theme.text }]}>
                npm run bridge
              </Text>
              <Text style={[styles.guideText, { color: theme.muted }]}>
                Exposes GET /api/health and POST /api/generate with automatic LiteRT-LM → Gemini →
                Mock routing.
              </Text>
            </View>

            <View style={styles.guideStep}>
              <Text style={[styles.guideTitle, { color: theme.text }]}>
                2. Optional: Serve Gemma 4 12B via LiteRT-LM (:9379)
              </Text>
              <Text selectable style={[styles.codeBlock, { backgroundColor: theme.surfaceAlt, color: theme.text }]}>
                {'litert-lm import \\\n  --from-huggingface-repo=litert-community/gemma-4-12B-it-litert-lm \\\n  gemma-4-12B-it.litertlm gemma4-12b\n\nlitert-lm serve --host 127.0.0.1 --port 9379'}
              </Text>
              <Text style={[styles.guideText, { color: theme.muted }]}>
                litert-lm serve exposes OpenAI-compatible /v1/chat/completions (no --model flag).
                The :8790 bridge translates requests automatically.
              </Text>
            </View>

            <View style={styles.guideStep}>
              <Text style={[styles.guideTitle, { color: theme.text }]}>
                3. Optional: Enable Gemini Interactions API
              </Text>
              <Text selectable style={[styles.codeBlock, { backgroundColor: theme.surfaceAlt, color: theme.text }]}>
                {'# server/.env\nGEMINI_API_KEY=your_api_key_here\nGEMINI_MODEL=gemini-2.5-flash'}
              </Text>
              <Text style={[styles.guideText, { color: theme.muted }]}>
                Keep GEMINI_API_KEY strictly in server/.env — never use EXPO_PUBLIC_* for secrets.
              </Text>
            </View>

            <View style={styles.guideStep}>
              <Text style={[styles.guideTitle, { color: theme.text }]}>
                4. Android Emulator & Physical Device Networking
              </Text>
              <Text selectable style={[styles.codeBlock, { backgroundColor: theme.surfaceAlt, color: theme.text }]}>
                {'# Android Emulator\nEXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8790\n# Or forward localhost directly:\nadb reverse tcp:8790 tcp:8790'}
              </Text>
              <Text style={[styles.guideText, { color: theme.muted }]}>
                iOS Simulator and Web use http://127.0.0.1:8790 directly. Physical devices should
                point EXPO_PUBLIC_API_BASE_URL at your workstation LAN IP.
              </Text>
            </View>
          </View>
        ) : null}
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
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 10,
  },
  fullWidth: {
    width: '100%',
  },
  templateList: {
    gap: 10,
  },
  templateCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  templateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  templateTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  templateSummary: {
    fontSize: 13,
    lineHeight: 18,
  },
  templatePrompt: {
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 2,
  },
  guideBody: {
    gap: 14,
    paddingTop: 4,
  },
  guideStep: {
    gap: 6,
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  guideText: {
    fontSize: 13,
    lineHeight: 18,
  },
  codeBlock: {
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});
