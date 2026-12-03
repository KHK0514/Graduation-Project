import { router } from 'expo-router';
import { Text } from 'react-native';

import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SceneCard, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { useGame } from '@/store/game';
import { palette, type } from '@/theme/tokens';

/** 06 탐색 보고 (13:558) */
export default function ExploreReport() {
  const { state } = useGame();
  const { progressPct, lastGainPct } = state.explore;
  const before = progressPct - lastGainPct;

  return (
    <ScreenShell
      title="탐색 보고"
      scene={
        <SceneCanvas background={SCENES.ruins} backgroundOpacity={0.72}>
          <At x={117} y={14}>
            <TagBadge label="조사 완료" tone="green" width={132} />
          </At>
          <Explorer x={143} y={139} w={88} h={140} shadow={{ x: 166, y: 263 }} />
          <At x={31} y={67}>
            <SceneCard width={304} height={103}>
              <Text style={[type.cardTitle, { color: palette.amber, fontSize: 17, lineHeight: 24 }]}>
                새로운 흔적을 발견했어요
              </Text>
              <Text style={[type.cardRow, { color: palette.textOnSecondary }]}>
                {'주거 시설의 조사 기록을 확보했습니다.\n기록을 가지고 방주로 돌아갑니다.'}
              </Text>
            </SceneCard>
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="탐색 보고" heading="조사 기록 +1" headingSize={22}>
          <PanelText>
            지역 조사 진척 {before}% → {progressPct}%
          </PanelText>
          <PanelGauge ratio={progressPct / 100} color={palette.green} />
          <PanelActions>
            <MetalButton variant="primary" label="방주로 복귀" onPress={() => router.navigate('/ark')} />
            <MetalButton label="이 지역 다시 탐색" onPress={() => router.back()} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
