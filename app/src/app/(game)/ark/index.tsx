import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { STEPS_GAUGE_FULL } from '@/components/hud/status';
import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SpeechBubble, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { STAGE_TAG, type PowerStage } from '@/features/ark/powerStage';
import { useArkDim, useArkStage } from '@/features/ark/useArkStage';
import { useGame } from '@/store/game';
import { palette } from '@/theme/tokens';

/** 단계별 대원 대사 (정상이 아닐 때만 바꿈) */
const STAGE_LINE: Partial<Record<PowerStage, string>> = {
  LOW: '불빛이 약해졌어요.\n전력을 모아야 해요.',
  BLACKOUT: '전력이 끊겼어요!\n조금이라도 걸어 볼까요?',
  DORMANT: '동물들이 잠들었어요.\n10Wh면 깨어나요.',
  ABANDON: '떠난 동물이 있어요.\n다시 부화하면 돌아와요.',
};

/** 01 방주 제어실 (13:178) */
export default function ArkControlRoom() {
  const { state } = useGame();
  const info = useArkStage();
  const dim = useArkDim();
  const stage = STAGE_TAG[info.stage];
  const evacuation = state.weather.kind === 'alert';
  const powerSave = state.power.powerSave;
  const steps = state.todaySteps.toLocaleString('ko-KR');
  const line =
    STAGE_LINE[info.stage] ??
    (evacuation
      ? '기상 특보예요.\n대피 모드로 버텨요.'
      : powerSave
        ? '절전 중이에요.\n부화와 탐색은 쉬어요.'
        : '부화기 상태를\n확인해 볼까요?');

  return (
    <ScreenShell
      title="방주 제어실"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.95} dim={dim}>
          <At x={12} y={12}>
            <TagBadge label="거점 · 방공호" width={116} />
          </At>
          <At x={264} y={12}>
            <TagBadge label={stage.label} tone={stage.tone} width={90} />
          </At>
          {/* 절전 중 표시 (Figma에 없음): 누르면 02 전력 제어에서 끌 수 있음 */}
          {powerSave ? (
            <At x={12} y={46}>
              <Pressable
                onPress={() => router.push('/ark/power')}
                accessibilityRole="button"
                accessibilityLabel="절전 중"
                accessibilityHint="전력 제어 화면에서 절전 모드를 끌 수 있어요"
                hitSlop={6}
              >
                <TagBadge label="절전 중" tone="amber" width={90} />
              </Pressable>
            </At>
          ) : null}
          {evacuation ? (
            <At x={264} y={46}>
              <TagBadge label="대피 모드" tone="red" width={90} />
            </At>
          ) : null}
          <Explorer x={139} y={203} w={86} h={137} />
          <At x={98} y={88}>
            <SpeechBubble width={179} text={line} />
          </At>
          {/* 발전기: Q11 — 크랭크 미니게임(1회 2Wh, 하루 10회) */}
          <At x={15} y={268} w={92} h={42}>
            <MetalButton label="발전기" height={42} onPress={() => router.push('/ark/generator')} />
          </At>
          <At x={260} y={208} w={92} h={42}>
            <MetalButton label="부화기" height={42} onPress={() => router.push('/ark/incubator')} />
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="오늘의 전력 확보" heading="걸음이 방주의 힘이 됩니다">
          <PanelText>오늘 걸음 {steps}보 · 전력 정산 완료</PanelText>
          <PanelGauge ratio={state.todaySteps / STEPS_GAUGE_FULL} color={palette.amber} />
          <PanelActions>
            <MetalButton variant="primary" label="전력 관리하기" onPress={() => router.push('/ark/power')} />
            <MetalButton label="외부 탐색 준비" onPress={() => router.navigate('/explore')} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
