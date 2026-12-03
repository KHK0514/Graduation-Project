import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  isMockWeatherAlert,
  setMockScenario,
  setMockWeatherAlert,
  type MockScenario,
} from '@/api/mock/mockApi';
import { MetalButton, MetalPanel, MetalTitleBar, PanelActions, PanelText } from '@/components/metal';
import { API_URL, DATA_SOURCE, SYNC_TRANSPORT } from '@/config';
import { addMockSteps, getStepMode, setStepMode } from '@/features/steps/stepReader';
import { useArkActions } from '@/features/sync/ArkSyncProvider';
import { useGame } from '@/store/game';
import {
  getAvailability,
  hasStepPermission,
  isSamsungDevice,
  openHealthConnectSettings,
  readHourlySteps,
  requestStepPermission,
  startOfToday,
  type HcAvailability,
  type HourlySteps,
} from '@/features/steps/healthConnect';
import { palette, space, type } from '@/theme/tokens';

const AVAIL_TEXT: Record<HcAvailability, string> = {
  available: '사용 가능',
  notInstalled: '설치 필요 — Play 스토어에서 Health Connect를 설치해 주세요',
  updateRequired: '업데이트 필요',
  unsupported: 'Android에서만 지원',
};

const SYNC_TEXT = { idle: '대기', syncing: '정산 중', ok: '완료', offline: '서버 연결 안 됨', error: '실패' } as const;

/** 개발용: 서버 연결 설정·정산 시험, Health Connect 가용성·권한·오늘 시간대별 걸음 확인 */
export default function HealthCheck() {
  const { state } = useGame();
  const { syncNow } = useArkActions();
  const [stepMode, setStepModeState] = useState(getStepMode());
  const [avail, setAvail] = useState<HcAvailability | null>(null);
  const [granted, setGranted] = useState<boolean | null>(null);
  const [hours, setHours] = useState<HourlySteps[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const a = await getAvailability();
      setAvail(a);
      if (a !== 'available') return;
      const g = await hasStepPermission();
      setGranted(g);
      if (g) setHours(await readHourlySteps(startOfToday()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const onRequest = async () => {
    try {
      const g = await requestStepPermission();
      setGranted(g);
      if (g) setHours(await readHourlySteps(startOfToday()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const total = hours?.reduce((s, h) => s + h.steps, 0) ?? 0;
  const showSamsungGuide = granted === true && hours !== null && total === 0 && isSamsungDevice();

  return (
    <SafeAreaView style={styles.root}>
      <MetalTitleBar title="연결 확인" showSettings={false} />
      <ScrollView contentContainerStyle={styles.body}>
        <MetalPanel label="연결 설정 (.env)" heading={DATA_SOURCE === 'server' ? '실제 서버' : '앱 안 목업 서버'}>
          <PanelText>
            {DATA_SOURCE === 'server' ? `서버 ${API_URL}` : '서버 없이 목업 정산'} · 걸음 {stepMode === 'mock' ? '가짜' : 'Health Connect'} · 전송{' '}
            {SYNC_TRANSPORT === 'hourly' ? '1시간 단위' : '합계'}
          </PanelText>
          <PanelText>정산 상태: {SYNC_TEXT[state.sync.kind]}{'message' in state.sync ? ` (${state.sync.message})` : ''}</PanelText>
          <PanelActions>
            <MetalButton variant="primary" label="지금 정산하기" onPress={() => syncNow({ forceSummary: true })} />
            <MetalButton
              label={stepMode === 'mock' ? '걸음 읽기: 가짜 → Health Connect' : '걸음 읽기: Health Connect → 가짜'}
              onPress={() => {
                const next = stepMode === 'mock' ? 'health-connect' : 'mock';
                setStepMode(next);
                setStepModeState(next);
              }}
            />
            {stepMode === 'mock' ? (
              <View style={styles.mockRow}>
                {[1000, 5000].map((n) => (
                  <MetalButton
                    key={n}
                    label={`+${n.toLocaleString('ko-KR')}보 걷기`}
                    style={styles.mockBtn}
                    onPress={() => {
                      addMockSteps(n);
                      syncNow({ forceSummary: true });
                    }}
                  />
                ))}
              </View>
            ) : null}
          </PanelActions>
        </MetalPanel>

        {DATA_SOURCE === 'mock' ? <ScenarioPanel /> : null}

        <MetalPanel label="Health Connect" heading={avail ? AVAIL_TEXT[avail] : '확인 중…'}>
          <PanelText>
            걸음 권한: {granted === null ? '확인 전' : granted ? '허용됨' : '허용 안 됨'}
          </PanelText>
          {error ? <Text style={[type.panelLabel, { color: palette.red }]}>오류: {error}</Text> : null}
        </MetalPanel>

        {showSamsungGuide ? (
          <MetalPanel label="걸음이 0으로 보이나요?" heading="삼성 헬스 공유를 켜 주세요">
            <PanelText>
              삼성 헬스 → 설정 → Health Connect에서 걸음 수 공유를 켜야 방주에 걸음이 반영됩니다.
            </PanelText>
          </MetalPanel>
        ) : null}

        {hours ? (
          <MetalPanel label={`오늘 시간대별 걸음 · 합계 ${total.toLocaleString('ko-KR')}보`}>
            {hours.length === 0 ? <PanelText>기록 없음</PanelText> : null}
            {hours.map((h) => (
              <View key={h.hourStart} style={styles.hourRow}>
                <Text style={[type.panelLabel, { color: palette.textMuted }]}>
                  {new Date(h.hourStart).getHours().toString().padStart(2, '0')}시
                </Text>
                <Text style={[type.panelLabel, { color: palette.amber }]}>{h.steps.toLocaleString('ko-KR')}보</Text>
                <Text style={[type.panelLabel, styles.origin]} numberOfLines={1}>
                  {h.dataOrigins.join(', ') || '-'}
                </Text>
              </View>
            ))}
          </MetalPanel>
        ) : null}

        <View style={styles.actions}>
          {avail === 'available' && granted === false ? (
            <MetalButton variant="primary" label="걸음 권한 요청" onPress={onRequest} />
          ) : null}
          {avail === 'available' ? (
            <MetalButton label="Health Connect 설정 열기" onPress={() => openHealthConnectSettings()} />
          ) : null}
          <MetalButton label="다시 확인" onPress={refresh} />
          <MetalButton label="방주로 돌아가기" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const SCENARIOS: { kind: MockScenario; label: string }[] = [
  { kind: 'NORMAL', label: '정상 (136Wh)' },
  { kind: 'LOW', label: '전력 부족 (40Wh)' },
  { kind: 'BLACKOUT', label: '방전 10시간' },
  { kind: 'DORMANT', label: '방전 30시간 (동면)' },
  { kind: 'ABANDON', label: '방전 80시간 (이탈)' },
];

/** 목업 모드 전용: 방주 5단계·대피 모드를 바로 띄워 보기 (개발·시연용) */
function ScenarioPanel() {
  const { syncNow, refresh } = useArkActions();
  const [alert, setAlert] = useState(isMockWeatherAlert());

  const apply = async (kind: MockScenario) => {
    setMockScenario(kind);
    await refresh();
    await syncNow({ forceSummary: true });
  };

  return (
    <MetalPanel label="상태 시나리오 (목업 전용)" heading="방주 단계 바로 보기">
      <PanelText>누르면 그 상태에서 정산하고 정산 요약을 띄웁니다. 동면·이탈은 정산에서 규칙대로 바뀝니다.</PanelText>
      <PanelActions>
        {SCENARIOS.map((s) => (
          <MetalButton key={s.kind} label={s.label} onPress={() => apply(s.kind)} />
        ))}
        <MetalButton
          label={alert ? '기상 특보 끄기' : '기상 특보 켜기 (대피 모드)'}
          onPress={async () => {
            setMockWeatherAlert(!alert);
            setAlert(!alert);
            await refresh();
          }}
        />
      </PanelActions>
    </MetalPanel>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  body: { paddingHorizontal: space.screenX, gap: 12, paddingBottom: 24 },
  hourRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  origin: { flex: 1, color: palette.gray },
  actions: { gap: space.panelGap },
  mockRow: { flexDirection: 'row', gap: space.panelGap },
  mockBtn: { flex: 1 },
});
