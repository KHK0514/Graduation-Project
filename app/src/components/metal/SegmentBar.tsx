import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  /** 0~1. 채울 비율 */
  ratio: number;
  color: string;
  offColor: string;
  segments: number;
  height: number;
  gap: number;
  background: string;
  /** 바깥 테두리 (패널 게이지용) */
  border?: string;
  padding?: number;
  style?: StyleProp<ViewStyle>;
};

/** 칸으로 나뉜 막대 게이지 — 상단 계기판(13칸)과 패널 게이지(20칸) 공용 */
export function SegmentBar({
  ratio,
  color,
  offColor,
  segments,
  height,
  gap,
  background,
  border,
  padding = 0,
  style,
}: Props) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * segments);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.row,
        { gap, padding, backgroundColor: background, height: height + padding * 2 },
        border ? { borderWidth: 1, borderColor: border, height: height + padding * 2 + 2 } : null,
        style,
      ]}
    >
      {Array.from({ length: segments }, (_, i) => (
        <View key={i} style={[styles.segment, { height, backgroundColor: i < filled ? color : offColor }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
  },
});
