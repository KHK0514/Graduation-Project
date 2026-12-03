import { View } from 'react-native';

import Rail from '../../../assets/figma/ui/panel-rail.svg';

/** 금속 UI / 고정 패널 (13:168) — 장면 아래 10px 금속 레일. 폭에 맞춰 늘어남 */
export function PanelRail() {
  return (
    <View style={{ height: 10, alignSelf: 'stretch' }}>
      <Rail width="100%" height={10} preserveAspectRatio="none" />
    </View>
  );
}
