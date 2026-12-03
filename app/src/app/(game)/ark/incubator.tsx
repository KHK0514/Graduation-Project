import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SpeechBubble, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { DATA_SOURCE } from '@/config';
import { SPECIES } from '@/data/species';
import { useArkDim } from '@/features/ark/useArkStage';
import { pickSpecies } from '@/features/incubator/pickSpecies';
import { INJECT_STEP_WH, useGame } from '@/store/game';
import { palette } from '@/theme/tokens';

import Incubator from '../../../../assets/figma/props/incubator.svg';

/** 03 생명 복원실 (13:330) */
export default function IncubatorRoom() {
  const { state, dispatch } = useGame();
  const { injectedWh, requiredWh } = state.incubator;
  const { wh, powerSave } = state.power;
  const dim = useArkDim();

  // 주입으로 복원이 끝나면 04로 이동
  const restoredBefore = useRef(state.lastRestoredCode);
  useEffect(() => {
    if (state.lastRestoredCode && state.lastRestoredCode !== restoredBefore.current) {
      restoredBefore.current = state.lastRestoredCode;
      router.replace('/ark/restored');
    }
  }, [state.lastRestoredCode]);

  // 서버에 부화기 API가 아직 없어 실제 서버 모드에서는 막아 둔다 (주입이 서버 전력과 어긋나므로)
  const blackout = wh <= 0;
  const blockedReason = blackout
    ? '방전으로 부화가 멈췄어요'
    : DATA_SOURCE === 'server'
    ? '부화기 서버 기능 준비 중'
    : powerSave
    ? '절전 모드에서는 주입할 수 없어요'
    : wh < INJECT_STEP_WH
      ? `저장 전력이 ${INJECT_STEP_WH} Wh보다 적어요`
      : null;
  const remaining = requiredWh - injectedWh;

  return (
    <ScreenShell
      title="생명 복원실"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.7} dim={dim}>
          <At x={12} y={12}>
            <TagBadge label={blackout ? '부화기 01 · 정지' : '부화기 01'} tone={blackout ? 'red' : 'green'} width={blackout ? 130 : 108} />
          </At>
          <At x={233} y={139} w={112} h={196}>
            <Incubator width={112} height={196} />
          </At>
          <Explorer x={113} y={201} w={87} h={138} />
          <At x={22} y={69}>
            <SpeechBubble
              width={194}
              text={
                blackout
                  ? '불이 꺼져서\n부화기가 멈췄어요.'
                  : remaining <= INJECT_STEP_WH
                    ? '이번 주입이면\n깨어날 것 같아요!'
                    : '조금만 더 전력을\n모으면 깨어날 거예요.'
              }
            />
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="복원 진행" heading="새 생명을 기다리는 중" headingSize={20}>
          <PanelText>
            누적 주입 {injectedWh} / {requiredWh} Wh{blockedReason ? ` · ${blockedReason}` : ''}
          </PanelText>
          <PanelGauge ratio={injectedWh / requiredWh} color={palette.green} />
          <PanelActions>
            <MetalButton
              variant="primary"
              label={`전력 ${INJECT_STEP_WH} Wh 주입`}
              disabled={blockedReason !== null}
              accessibilityHint={blockedReason ?? undefined}
              onPress={() => {
                // 이번 주입으로 가득 차면 태어날 종을 뽑는다 (희귀도 확률 + 미보유 가중치, Q13·N2)
                const hatches = injectedWh + INJECT_STEP_WH >= requiredWh;
                const hatchCode = hatches
                  ? pickSpecies(SPECIES, new Set(Object.keys(state.dex)))
                  : undefined;
                dispatch({ type: 'inject', hatchCode });
              }}
            />
            <MetalButton label="방주로 돌아가기" onPress={() => router.dismissTo('/ark')} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
