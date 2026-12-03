import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Rivet } from '@/components/metal';
import { metal, radius } from '@/theme/tokens';

type Props = {
  width: number;
  height?: number;
  /** 기본 #59604A. 도감 단말기 #687558, 복원 공개 #8A632B */
  border?: string;
  padding?: number;
  gap?: number;
  align?: 'flex-start' | 'center';
  glow?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * 장면 위 금속 카드 — 시설 전력 분배(13:836), 현장 보고(13:1021),
 * 복원 공개(13:950), 복원 기록 단말기(13:1098). 모서리 리벳 + 안쪽 그림자.
 */
export function SceneCard({
  width,
  height,
  border = metal.titleBar.border,
  padding = 12,
  gap = 5,
  align = 'flex-start',
  glow = false,
  children,
  style,
}: Props) {
  return (
    <View
      style={[
        styles.card,
        { width, height, borderColor: border, padding, gap, alignItems: align },
        glow && styles.glow,
        style,
      ]}
    >
      <LinearGradient colors={[metal.titleBar.from, metal.titleBar.to]} style={StyleSheet.absoluteFill} />
      <View style={[styles.corner, { left: 4 }]}>
        <Rivet side="left" inset={0} />
      </View>
      <View style={[styles.corner, { right: 4 }]}>
        <Rivet side="right" inset={0} />
      </View>
      {children}
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={styles.innerShadow} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.button,
    overflow: 'hidden',
  },
  glow: {
    // Figma: 0 0 22px rgba(229,178,82,0.15)
    boxShadow: '0px 0px 22px 0px rgba(229,178,82,0.15)',
  },
  corner: {
    position: 'absolute',
    top: 4,
    width: 4,
    height: 4,
  },
  innerShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 5,
  },
});
