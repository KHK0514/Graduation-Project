import { StyleSheet, View } from 'react-native';

import Rivet4 from '../../../assets/figma/ui/rivet-4.svg';
import Rivet5 from '../../../assets/figma/ui/rivet-5.svg';

type Props = {
  side: 'left' | 'right';
  /** 4px: 버튼·탭, 5px: 제목 패널 */
  size?: 4 | 5;
  inset?: number;
};

/** 금속 패널 양 끝의 리벳 장식 (Figma Ellipse 에셋) */
export function Rivet({ side, size = 4, inset = 7 }: Props) {
  const Svg = size === 5 ? Rivet5 : Rivet4;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrap,
        { width: size, height: size, marginTop: -size / 2 },
        side === 'left' ? { left: inset } : { right: inset },
      ]}
    >
      <Svg width={size} height={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: '50%',
  },
});
