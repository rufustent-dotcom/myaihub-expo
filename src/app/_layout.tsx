import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { WorkspaceProvider } from '@/context/WorkspaceContext';
import { useAppTheme } from '@/lib/theme';

function AppTabs() {
  const theme = useAppTheme();
  return (
    <NativeTabs
      backgroundColor={theme.surface}
      indicatorColor={theme.accentSoft}
      tintColor={theme.accent}
      labelStyle={{
        default: { color: theme.muted },
        selected: { color: theme.accent },
      }}
    >
      <NativeTabs.Trigger name="(workspace)">
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
        <NativeTabs.Trigger.Label>Workspace</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
        <NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="studio">
        <NativeTabs.Trigger.Icon sf="timeline.selection" md="timeline" />
        <NativeTabs.Trigger.Label>Studio</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

export default function RootLayout() {
  return (
    <WorkspaceProvider>
      <StatusBar style="auto" />
      <AppTabs />
    </WorkspaceProvider>
  );
}
