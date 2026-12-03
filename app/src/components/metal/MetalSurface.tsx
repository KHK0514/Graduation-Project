import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  from: string;
  to: string;
  border: string;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** 위→아래 금속 그라데이션 + 1px 테두리. 모든 금속 UI의 바탕 */
export function MetalSurface({ from, to, border, radius = 4, style, children }: Props) {
  return (
    <LinearGradient
      colors={[from, to]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={[styles.base, { borderColor: border, borderRadius: radius }, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: 'hidden',
  },
});
