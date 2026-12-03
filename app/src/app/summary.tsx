import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { ServerArkStatus, SettleSummary } from '@/api/types';
import { MetalButton, MetalPanel, PanelActions, PanelText } from '@/components/metal';
import { isSamsungDevice } from '@/features/steps/healthConnect';
import { useGame } from '@/store/game';
import { font, palette } from '@/theme/tokens';

const STATUS_KO: Record<ServerArkStatus, string> = { NORMAL: '정상', LOW_POWER: '전력 부족', BLACKOUT: '방전' };
const ANIMAL_KO = { ACTIVE: '활동', DORMANT: '동면', LEFT: '떠남' } as const;

const REJECT_KO: Record<string, string> = {
  HOURLY_CAP: '한 시간에 인정되는 걸음(12,000보)을 넘은 부분은 빠졌어요.',
  DAILY_CAP: '하루 인정 상한(15,000보)을 넘은 부분은 빠졌어요.',
  BATTERY_FULL: '방주 저장소가 가득 차서 일부는 저장하지 못했어요.',
  OVERLAP: '이미 반영된 걸음이라 다시 더하지 않았어요.',
  FUTURE_TIME: '기기 시간이 맞지 않아 걸음을 반영하지 못했어요.',
  INVALID_INPUT: '걸음 기록을 읽지 못했어요.',
};

/** 날씨 안내 — 팀 합의 4번: 보너스가 소모를 다 메우지 못하므로 "조금 더 걸으면 만회" 방향 */
function weatherNote(s: SettleSummary): string | null {
  switch (s.weather) {
    case 'ALERT':
      return '기상 특보로 대피 모드였어요. 소모는 평소대로, 실내 걸음엔 보너스가 붙어요.';
    case 'RAIN':
      return '비 때문에 소모가 조금 늘었어요. 실내에서 평소보다 조금 더 걸으면 만회할 수 있어요.';
    case 'SNOW':
      return '눈·한파로 소모가 늘었어요. 실내에서 평소보다 조금 더 걸으면 만회할 수 있어요.';
    case 'HEAT':
      return '폭염으로 소모가 늘었어요. 시원한 실내에서 조금 더 걸으면 만회할 수 있어요.';
    case 'CLOUDY':
      return '흐린 날이라 소모가 약간 늘었어요.';
    default:
      return null;
  }
}

const wh = (n: number) => `${n.toFixed(1)} Wh`;

/** 정산 요약 (F-15, UC-01 5단계) — Figma 없음, 금속 패널로 구성 */
export default function Summary() {
  const { state, dispatch } = useGame();
  const s = state.lastSummary;
  const close = () => {
    dispatch({ type: 'clearSummary' });
    router.back();
  };

  if (!s) {
    return (
      <View style={styles.backdrop}>
        <MetalPanel label="정산 요약" heading="새로 정산할 내용이 없어요" style={styles.panel}>
          <PanelActions>
            <MetalButton variant="primary" label="확인" onPress={close} />
          </PanelActions>
        </MetalPanel>
      </View>
    );
  }

  const net = s.chargedWh - s.consumedWh;
  const note = weatherNote(s);
  const rejects = s.rejectReasons.map((r) => REJECT_KO[r]).filter(Boolean);
  const showSamsung = s.acceptedSteps === 0 && state.stepFail === null && isSamsungDevice();

  return (
    <View style={styles.backdrop}>
      <MetalPanel
        label={`다녀오신 ${s.elapsedHours}시간 동안`}
        heading={net >= 0 ? `방주 전력 +${net.toFixed(1)} Wh` : `방주 전력 ${net.toFixed(1)} Wh`}
        headingColor={net >= 0 ? palette.green : palette.amber}
        style={styles.panel}
      >
        <Line label={`걸음 ${s.acceptedSteps.toLocaleString('ko-KR')}보`} value={`+${wh(s.chargedWh)}`} color={palette.amber} />
        <Line label="방주 유지" value={`−${wh(s.consumedWh)}`} color={palette.textMuted} />
        <Line
          label="방주 상태"
          value={
            s.statusBefore === s.statusAfter
              ? `${STATUS_KO[s.statusAfter]} 유지`
              : `${STATUS_KO[s.statusBefore]} → ${STATUS_KO[s.statusAfter]}`
          }
          color={s.statusAfter === 'NORMAL' ? palette.green : s.statusAfter === 'LOW_POWER' ? palette.amber : palette.red}
        />
        {s.blackoutHours > 0 ? <Line label="정전 시간" value={`${s.blackoutHours}시간`} color={palette.red} /> : null}
        {s.animalChanges.map((c) => (
          <Line
            key={c.id}
            label={c.name}
            value={`${ANIMAL_KO[c.from]} → ${ANIMAL_KO[c.to]}`}
            color={c.to === 'ACTIVE' ? palette.green : palette.amber}
          />
        ))}
        {note ? <PanelText>{note}</PanelText> : null}
        {rejects.map((r) => (
          <PanelText key={r}>{r}</PanelText>
        ))}
        {state.stepFail === 'NO_PERMISSION' ? (
          <PanelText>걸음 권한이 없어 시간 경과분만 정산했어요. 설정 → 걸음 기록 연동에서 연결할 수 있어요.</PanelText>
        ) : null}
        {showSamsung ? (
          <PanelText body>걸음이 0으로 보이면 삼성 헬스 → 설정 → Health Connect에서 걸음 수 공유를 켜 주세요.</PanelText>
        ) : null}
        {s.animalChanges.some((c) => c.to === 'LEFT') ? (
          <PanelText body>떠난 동물의 도감 기록은 그대로 남아 있어요. 다시 복원하면 방주로 돌아와요.</PanelText>
        ) : null}
        <PanelActions>
          <MetalButton variant="primary" label="확인" onPress={close} />
        </PanelActions>
      </MetalPanel>
    </View>
  );
}

function Line({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,8,6,0.78)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  panel: { gap: 10, paddingVertical: 16 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: palette.textOnSecondary },
  lineValue: { fontFamily: font.bold, fontSize: 13, lineHeight: 18 },
});
