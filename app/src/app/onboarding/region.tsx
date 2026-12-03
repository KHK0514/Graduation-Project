import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MetalButton, MetalPanel, MetalTitleBar, PanelText } from '@/components/metal';
import { findRegion, REGIONS } from '@/data/regions';
import { useGame } from '@/store/game';
import { palette, space } from '@/theme/tokens';

/** 날씨 지역 직접 선택 — 시/도 17개 (Figma 없음, 팀 합의 1번) */
export default function RegionPicker() {
  const { state, dispatch } = useGame();
  const [code, setCode] = useState<string | null>(state.region.code);
  const picked = findRegion(code);

  return (
    <SafeAreaView style={styles.root}>
      <MetalTitleBar title="날씨 지역 선택" showSettings={false} />
      <ScrollView contentContainerStyle={styles.body}>
        <MetalPanel label="시/도 선택" heading={picked ? picked.name : '사는 지역을 골라 주세요'}>
          <PanelText>이 지역의 3시간 단위 날씨로 방주 소모와 보너스를 계산해요.</PanelText>
        </MetalPanel>
        <View style={styles.grid}>
          {REGIONS.map((r) => (
            <MetalButton
              key={r.code}
              label={r.short}
              height={44}
              variant={r.code === code ? 'primary' : 'secondary'}
              style={styles.cell}
              onPress={() => setCode(r.code)}
            />
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <MetalButton
          variant="primary"
          label="이 지역으로 정하기"
          disabled={!code}
          onPress={() => {
            if (!code) return;
            dispatch({ type: 'setRegion', code, source: 'MANUAL' });
            router.back();
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  body: { paddingHorizontal: space.screenX, paddingTop: 6, gap: 12, paddingBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '31.5%' },
  footer: { paddingHorizontal: space.screenX, paddingVertical: 12 },
});
