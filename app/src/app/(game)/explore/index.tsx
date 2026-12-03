import { router } from 'expo-router';

import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SpeechBubble, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { useGame } from '@/store/game';
import { palette } from '@/theme/tokens';

/** 05 외부 탐색 (13:482) — 규칙 미정(Q14)이라 목업 진척만 */
export default function Explore() {
  const { state, dispatch } = useGame();
  const { sectorName, nextSectorName, progressPct } = state.explore;
  const blocked = state.power.powerSave; // Q7: 절전 중 탐색 불가

  return (
    <ScreenShell
      title="외부 탐색"
      scene={
        <SceneCanvas background={SCENES.ruins} backgroundOpacity={0.95}>
          <At x={12} y={12}>
            <TagBadge label="외부 구역 01" width={120} />
          </At>
          <At x={264} y={12}>
            <TagBadge label={blocked ? '절전 중' : '탐색 가능'} tone={blocked ? 'gray' : 'green'} width={90} />
          </At>
          <Explorer x={126} y={142} w={86} h={137} shadow={{ x: 149, y: 263 }} />
          <At x={115} y={82}>
            <SpeechBubble width={216} text={'폐허 너머에 남은 흔적을\n찾아보겠습니다.'} />
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="현재 탐색 지역" heading={sectorName} headingSize={22}>
          <PanelText>
            지역 조사 진척 {progressPct}% · 다음 구역: {nextSectorName}
          </PanelText>
          <PanelGauge ratio={progressPct / 100} color={palette.amber} />
          <PanelActions>
            <MetalButton
              variant="primary"
              label={`${sectorName} 탐색 시작`}
              disabled={blocked}
              accessibilityHint={blocked ? '절전 모드에서는 탐색할 수 없어요' : undefined}
              onPress={() => {
                dispatch({ type: 'runExplore' });
                router.push('/explore/report');
              }}
            />
            <MetalButton label="방주로 돌아가기" onPress={() => router.navigate('/ark')} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
