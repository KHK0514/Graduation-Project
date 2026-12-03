import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { metal, palette, radius, size, space, type } from '@/theme/tokens';

import { MetalSurface } from './MetalSurface';
import { Rivet } from './Rivet';
import { SettingsButton } from './SettingsButton';

type Props = {
  title: string;
  onPressSettings?: () => void;
  /** 설정 화면처럼 톱니가 필요 없는 경우 false */
  showSettings?: boolean;
};

/** 금속 제목 패널 (13:237) — 가운데 호박색 제목, 왼쪽 리벳, 오른쪽 설정 버튼 */
export function MetalTitleBar({ title, onPressSettings, showSettings = true }: Props) {
  const t = metal.titleBar;
  return (
    <View style={styles.outer}>
      <MetalSurface from={t.from} to={t.to} border={t.border} radius={radius.button} style={styles.bar}>
        <Text style={[type.title, { color: t.text }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        <Rivet side="left" size={5} />
        {showSettings ? (
          <View style={styles.settings}>
            <SettingsButton onPress={onPressSettings} />
          </View>
        ) : null}
        {/* Figma의 inset 그림자(0 2 3 rgba(0,0,0,.65))를 위쪽 음영으로 근사 */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
          style={styles.innerShadow}
        />
      </MetalSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: palette.void,
    paddingHorizontal: space.screenX,
    paddingBottom: 6,
  },
  bar: {
    height: size.titleBar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settings: {
    position: 'absolute',
    right: -1,
    top: -1,
  },
  innerShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 5,
  },
});
