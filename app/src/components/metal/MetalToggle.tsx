import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, toggle, type } from '@/theme/tokens';

import KnobOff from '../../../assets/figma/ui/toggle-knob-off.svg';
import KnobOn from '../../../assets/figma/ui/toggle-knob-on.svg';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
};

/** 금속 UI / 켜기·끄기 (23:508) — 64×44 터치 영역, 56×26 트랙 */
export function MetalToggle({ value, onValueChange, accessibilityLabel }: Props) {
  const Knob = value ? KnobOn : KnobOff;
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      style={styles.hit}
    >
      <View style={[styles.track, { backgroundColor: value ? toggle.trackOn : toggle.trackOff }]} />
      <View style={[styles.knob, { left: value ? 38 : 8 }]}>
        <Knob width={18} height={18} />
      </View>
      <Text
        style={[
          type.toggle,
          styles.label,
          value ? { left: 13, color: toggle.labelOn } : { left: 36, color: toggle.labelOff },
        ]}
      >
        {value ? '켬' : '끔'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 64,
    height: 44,
  },
  track: {
    position: 'absolute',
    left: 4,
    top: 9,
    width: 56,
    height: 26,
    borderRadius: radius.toggle,
  },
  knob: {
    position: 'absolute',
    top: 13,
    width: 18,
    height: 18,
  },
  label: {
    position: 'absolute',
    top: 15,
  },
});
