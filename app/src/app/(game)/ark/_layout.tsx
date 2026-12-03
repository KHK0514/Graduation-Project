import { Stack } from 'expo-router';

import { palette } from '@/theme/tokens';

/** 방주 탭 스택: 01 제어실 → 02 전력 제어 / 03 복원실 → 04 복원 완료 (2단계에서 화면 추가) */
export default function ArkLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.void } }} />;
}
