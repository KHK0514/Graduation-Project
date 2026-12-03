import { Pressable, StyleSheet } from 'react-native';

import { metal, radius, size } from '@/theme/tokens';

import Gear from '../../../assets/figma/ui/gear.svg';

type Props = { onPress?: () => void };

/** 금속 UI / 설정 열기 (23:456) — 44×44 터치 영역, 22px 톱니 */
export function SettingsButton({ onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="환경 설정 열기"
      hitSlop={4}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.75 }]}
    >
      <Gear width={22} height={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: size.settingsButton,
    height: size.settingsButton,
    borderRadius: radius.gauge,
    backgroundColor: metal.settingsButton.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
