import { StyleSheet, Text, View } from 'react-native';

import { palette, radius, type } from '@/theme/tokens';

/** 탐색자 안내 말풍선 (13:791) — 58px 높이, 9px 안쪽 여백 */
export function SpeechBubble({ text, width }: { text: string; width: number }) {
  return (
    <View style={[styles.bubble, { width }]} accessibilityLiveRegion="polite">
      <Text style={[type.bubble, { color: palette.textBubble }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    minHeight: 58,
    padding: 9,
    borderRadius: radius.tag,
    backgroundColor: palette.bubble,
  },
});
