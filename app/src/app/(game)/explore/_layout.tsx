import { Stack } from 'expo-router';

import { palette } from '@/theme/tokens';

/** 탐색 탭 스택: 05 외부 탐색 → 06 탐색 보고 */
export default function ExploreLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.void } }} />;
}
