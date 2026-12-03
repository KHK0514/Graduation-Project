import { router } from 'expo-router';
import { Text } from 'react-native';

import { MetalButton, MetalPanel, PanelActions, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SceneCard, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { findSpecies } from '@/data/species';
import { useGame } from '@/store/game';
import { font, palette, type } from '@/theme/tokens';

/** 04 복원 완료 (13:406) */
export default function Restored() {
  const { state } = useGame();
  const species = findSpecies(state.lastRestoredCode ?? 'holland-lop');
  const Art = species?.reveal ?? species?.dex;
  const isDuplicate = (state.dex[species?.code ?? '']?.count ?? 0) > 1;

  return (
    <ScreenShell
      title="복원 완료"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.4}>
          <At x={122} y={14}>
            <TagBadge label="복원 성공" width={122} />
          </At>
          <At x={60} y={65}>
            <SceneCard width={246} height={230} border="#8A632B" align="center" gap={7} glow style={{ paddingTop: 22 }}>
              <Text style={[type.cardTitle, { color: palette.amber, fontSize: 16, lineHeight: 22 }]}>
                새로운 생명이 도착했어요
              </Text>
              {Art ? <Art.Svg width={166} height={130} /> : null}
              <Text style={{ fontFamily: font.bold, fontSize: 21, lineHeight: 29, color: palette.textOnSecondary }}>
                {species?.nameKo}
              </Text>
            </SceneCard>
          </At>
          <Explorer x={277} y={222} w={68} h={108} />
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="방주 합류" heading="작은 발걸음, 새로운 시작" headingSize={19}>
          <PanelText body>
            {isDuplicate
              ? '같은 종이 한 마리 더 생활실에 합류했어요.\n도감 복원 횟수가 늘었습니다.'
              : '동물 생활실에 합류했어요.\n도감에도 복원 기록이 남았습니다.'}
          </PanelText>
          <PanelActions>
            <MetalButton
              variant="primary"
              label="동물 만나러 가기"
              onPress={() => router.navigate({ pathname: '/animals', params: { species: species?.code } })}
            />
            <MetalButton
              label="도감에서 확인"
              onPress={() => router.navigate({ pathname: '/dex', params: { species: species?.code } })}
            />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
