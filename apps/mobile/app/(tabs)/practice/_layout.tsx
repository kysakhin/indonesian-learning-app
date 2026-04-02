import { Stack } from 'expo-router';

/**
 * Stack inside the Practice tab so Android hardware back pops practice list → detail
 * instead of jumping to another tab (e.g. Home).
 */
export default function PracticeLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
