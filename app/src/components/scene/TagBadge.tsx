import { StyleSheet, Text, View } from 'react-native';

import { palette, radius, size, type } from '@/theme/tokens';

type Props = {
  label: string;
  /** 호박색 = 장소·강조, 초록 = 정상·생명 */
  tone?: 'amber' | 'green' | 'red' | 'gray';
  width: number;
};

const TONE = { amber: palette.amber, green: palette.green, red: palette.red, gray: palette.gray } as const;

/** 장면 위 작은 상태 태그 (예: 13:786 거점 · 방공호, 13:788 정상 가동) */
export function TagBadge({ label, tone = 'amber', width }: Props) {
  const c = TONE[tone];
  return (
    <View style={[styles.tag, { width, borderColor: c }]} accessibilityRole="text">
      <Text style={[type.tag, { color: c }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    height: size.tag,
    borderWidth: 1,
    borderRadius: radius.tag,
    backgroundColor: palette.tagBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
