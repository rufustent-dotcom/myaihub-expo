import { Stack } from 'expo-router';

export default function StudioLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true }}>
      <Stack.Screen name="index" options={{ title: 'Interactions Studio' }} />
    </Stack>
  );
}
