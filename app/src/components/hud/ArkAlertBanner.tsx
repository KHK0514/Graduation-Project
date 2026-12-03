import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { EVACUATION_NOTICE, STAGE_TAG, stageNotice, TONE_COLOR } from '@/features/ark/powerStage';
import { useArkStage } from '@/features/ark/useArkStage';
import { useGame } from '@/store/game';
import { font, palette } from '@/theme/tokens';

/**
 * 상단 상태 표시창 아래 안내 (Figma에 없음 — Q15: 기존 컴포넌트 스타일로 구성)
 * - 방주 5단계 중 정상이 아닐 때 단계·남은 시간
 * - 기상 특보 시 대피 모드
 * 누르면 02 전력 제어로 이동한다.
 */
export function ArkAlertBanner() {
  const { state } = useGame();
  const info = useArkStage();
  const stageText = stageNotice(info);
  const evacuation = state.weather.kind === 'alert';
  if (!stageText && !evacuation) return null;

  const color = stageText ? TONE_COLOR[STAGE_TAG[info.stage].tone] : palette.red;
  const lines = [stageText, evacuation ? EVACUATION_NOTICE : null].filter((l): l is string => l !== null);

  return (
    <Pressable
      onPress={() => router.navigate('/ark/power')}
      accessibilityRole="button"
      accessibilityLabel={lines.join('. ')}
      accessibilityHint="전력 제어 화면을 엽니다"
      style={({ pressed }) => [styles.box, { borderColor: color }, pressed && { opacity: 0.7 }]}
    >
      {lines.map((line, i) => (
        <Text
          key={i}
          style={[styles.text, { color: i === 0 && stageText ? color : palette.red }]}
          numberOfLines={1}
        >
          {line}
        </Text>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 12,
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 3,
    backgroundColor: palette.tagBg,
  },
  text: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
});
