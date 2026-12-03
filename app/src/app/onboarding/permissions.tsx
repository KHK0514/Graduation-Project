import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MetalButton, MetalPanel, MetalTitleBar, PanelActions, PanelText } from '@/components/metal';
import { findRegion } from '@/data/regions';
import { locateRegion } from '@/features/region/locateRegion';
import { getAvailability, type HcAvailability } from '@/features/steps/healthConnect';
import { getStepMode, requestPermission } from '@/features/steps/stepReader';
import { useGame } from '@/store/game';
import { palette, space } from '@/theme/tokens';

const HC_STORE_URL = 'market://details?id=com.google.android.apps.healthdata';

/** 권한 안내 (Figma 없음 — Q15: 기존 금속 컴포넌트로 구성) */
export default function Permissions() {
  const { state, dispatch } = useGame();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromSettings = from === 'settings';
  const [hc, setHc] = useState<HcAvailability | null>(null);
  const [busy, setBusy] = useState(false);
  const [locNote, setLocNote] = useState<string | null>(null);
  const region = findRegion(state.region.code);

  const connectSteps = async () => {
    setBusy(true);
    try {
      if (getStepMode() !== 'mock') {
        const a = await getAvailability();
        setHc(a);
        if (a !== 'available') return;
      }
      const ok = await requestPermission();
      dispatch({ type: 'setStepPermission', value: ok ? 'granted' : 'denied' });
    } catch {
      dispatch({ type: 'setStepPermission', value: 'denied' });
    } finally {
      setBusy(false);
    }
  };

  const findByLocation = async () => {
    setBusy(true);
    setLocNote(null);
    const r = await locateRegion();
    setBusy(false);
    if (r.kind === 'ok') {
      dispatch({ type: 'setRegion', code: r.regionCode, source: 'GPS' });
      return;
    }
    setLocNote(r.kind === 'denied' ? '위치 권한 없이도 지역을 직접 고를 수 있어요.' : '위치로 지역을 찾지 못했어요. 직접 골라 주세요.');
    router.push({ pathname: '/onboarding/region', params: { from } });
  };

  const finish = () => {
    if (fromSettings) {
      router.back();
      return;
    }
    dispatch({ type: 'finishOnboarding' });
    // 방주에 들어가면 ArkSyncProvider가 정산하고 요약을 띄운다
    router.replace('/ark');
  };

  const stepText =
    hc === 'notInstalled' || hc === 'updateRequired'
      ? 'Health Connect 앱이 필요해요. 설치(또는 업데이트) 후 다시 연결해 주세요.'
      : hc === 'unsupported'
        ? '이 기기에서는 걸음 연동을 지원하지 않아요.'
        : state.stepPermission === 'granted'
          ? '연결되었어요. 앱을 열 때마다 걸음을 한 번에 가져옵니다.'
          : state.stepPermission === 'denied'
            ? '걸음 없이도 발전기로 방주를 지킬 수 있어요. 언제든 설정에서 다시 연결할 수 있습니다.'
            : '현실의 걸음이 방주의 전력이 됩니다. 걸음 수만 읽고, 다른 건강 정보는 읽지 않아요.';

  return (
    <SafeAreaView style={styles.root}>
      <MetalTitleBar title="방주 연결 준비" showSettings={false} />
      <ScrollView contentContainerStyle={styles.body}>
        <MetalPanel
          label="1 · 걸음 기록"
          heading={state.stepPermission === 'granted' ? '걸음 연결됨' : '걸음을 전력으로'}
          headingColor={state.stepPermission === 'granted' ? palette.green : palette.amber}
        >
          <PanelText body>{stepText}</PanelText>
          <PanelActions>
            {hc === 'notInstalled' || hc === 'updateRequired' ? (
              <MetalButton variant="primary" label="Health Connect 설치" onPress={() => Linking.openURL(HC_STORE_URL)} />
            ) : null}
            {state.stepPermission !== 'granted' ? (
              <MetalButton
                variant={hc === 'notInstalled' || hc === 'updateRequired' ? 'secondary' : 'primary'}
                label="걸음 기록 연결"
                disabled={busy}
                onPress={connectSteps}
              />
            ) : null}
          </PanelActions>
        </MetalPanel>

        <MetalPanel
          label="2 · 날씨 지역"
          heading={region ? `${region.name}` : '지역을 정해 주세요'}
          headingColor={region ? palette.green : palette.amber}
        >
          <PanelText body>
            {locNote ??
              '현실 날씨가 방주의 전력 소모와 보너스에 반영됩니다. 좌표는 저장하지 않고 시/도만 사용해요.'}
          </PanelText>
          <PanelActions>
            <MetalButton variant={region ? 'secondary' : 'primary'} label="현재 위치로 찾기" disabled={busy} onPress={findByLocation} />
            <MetalButton label="시/도 직접 고르기" onPress={() => router.push({ pathname: '/onboarding/region', params: { from } })} />
          </PanelActions>
        </MetalPanel>

        <MetalButton
          variant="primary"
          label={fromSettings ? '설정으로 돌아가기' : '방주로 출발'}
          disabled={!fromSettings && !region}
          accessibilityHint={!region ? '날씨 지역을 먼저 정해 주세요' : undefined}
          onPress={finish}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  body: { paddingHorizontal: space.screenX, paddingTop: 6, gap: 12, paddingBottom: 24 },
});
