import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/tokens';

/** 그림이 아직 없는 종 — 도감 미발견 칸과 같은 물음표 표시 (#53614A) */
export function UnknownAnimal({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.box, { width, height }]}>
      <Text style={[styles.q, { fontSize: Math.round(height * 0.55), lineHeight: Math.round(height * 0.75) }]}>?</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#53614A',
    borderRadius: 6,
  },
  q: { fontFamily: font.bold, color: '#53614A' },
});
