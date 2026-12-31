import { Stack } from 'expo-router';

export default function WorkspaceLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true }}>
      <Stack.Screen name="index" options={{ title: 'MyAIHub' }} />
    </Stack>
  );
}
