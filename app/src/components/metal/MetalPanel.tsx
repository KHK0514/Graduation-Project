import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { metal, palette, panelGauge, radius, space, type } from '@/theme/tokens';

import { MetalSurface } from './MetalSurface';
import { SegmentBar } from './SegmentBar';

type Props = {
  /** 작은 회색 라벨 (예: "오늘의 전력 확보") */
  label?: string;
  /** 큰 제목. 기본 호박색, 생명·정상 상태는 green */
  heading?: string;
  headingColor?: string;
  /** 화면마다 18~22px (Figma) */
  headingSize?: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** 하단 전용 조작 패널 (13:248) — 라벨·제목·설명·게이지·버튼을 담는 금속 패널 */
export function MetalPanel({ label, heading, headingColor = palette.amber, headingSize, children, style }: Props) {
  const t = metal.panel;
  return (
    <MetalSurface from={t.from} to={t.to} border={t.border} radius={radius.gauge} style={[styles.panel, style]}>
      {label ? <Text style={[type.panelLabel, styles.muted]}>{label}</Text> : null}
      {heading ? (
        <Text
          style={[
            type.panelHeading,
            { color: headingColor },
            headingSize ? { fontSize: headingSize, lineHeight: Math.round(headingSize * 1.4) } : null,
          ]}
          accessibilityRole="header"
        >
          {heading}
        </Text>
      ) : null}
      {children}
    </MetalSurface>
  );
}

/** 패널 안 설명 문구. body = 본문색(#E5E0CB) 12px (04·07·08 화면) */
export function PanelText({ children, body = false }: { children: ReactNode; body?: boolean }) {
  return (
    <Text style={body ? [type.panelBody, { color: palette.textOnSecondary }] : [type.panelLabel, styles.muted]}>
      {children}
    </Text>
  );
}

/** 패널 구획 게이지 (13:805) — 20칸, 6px, 테두리 #59604A */
export function PanelGauge({ ratio, color }: { ratio: number; color: string }) {
  return (
    <SegmentBar
      ratio={ratio}
      color={color}
      offColor={panelGauge.segmentOff}
      segments={panelGauge.segments}
      height={6}
      gap={3}
      padding={2}
      background={palette.void}
      border={panelGauge.border}
    />
  );
}

/** 패널 안 버튼 묶음 */
export function PanelActions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({
  panel: {
    padding: space.panelPad,
    gap: space.panelGap,
  },
  muted: {
    color: palette.textMuted,
  },
  actions: {
    gap: space.panelGap,
    marginTop: 'auto',
  },
});
