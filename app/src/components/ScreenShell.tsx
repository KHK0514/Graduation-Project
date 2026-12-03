import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { MetalTitleBar } from '@/components/metal';
import { palette, space } from '@/theme/tokens';

type Props = {
  title: string;
  /** 장면 영역 (배경·캐릭터·핫스팟) */
  scene?: ReactNode;
  /** 하단 고정 금속 패널 */
  panel?: ReactNode;
  showSettings?: boolean;
};

/** 탭 화면 공통 뼈대: 제목 바 → 장면 → 금속 패널 (상태 표시창·탭 바는 (game)/_layout 에서) */
export function ScreenShell({ title, scene, panel, showSettings = true }: Props) {
  return (
    <View style={styles.root}>
      <MetalTitleBar title={title} showSettings={showSettings} onPressSettings={() => router.push('/settings')} />
      <View style={styles.scene}>{scene}</View>
      {panel ? <View style={styles.panel}>{panel}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.void,
  },
  scene: {
    flex: 1,
    paddingHorizontal: space.screenX,
  },
  panel: {
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: space.screenX,
  },
});
