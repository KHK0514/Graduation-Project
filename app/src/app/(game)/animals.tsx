import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';

import { MetalButton, MetalPanel, PanelActions, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SpeechBubble, TagBadge } from '@/components/scene';
import { UnknownAnimal } from '@/components/scene/UnknownAnimal';
import { ScreenShell } from '@/components/ScreenShell';
import { speciesView } from '@/data/speciesView';
import { WAKE_AT_WH } from '@/features/ark/powerStage';
import { useArkDim } from '@/features/ark/useArkStage';
import { useGame, type AnimalStatus } from '@/store/game';
import { palette } from '@/theme/tokens';

/** 동물 자리 (Figma 13:1064 / 13:1071 / 13:1078 위치, 이후 자리는 임시) */
const SLOTS = [
  { x: 21, y: 249 },
  { x: 121, y: 249 },
  { x: 215, y: 275 },
  { x: 40, y: 190 },
  { x: 150, y: 195 },
];
/** 그림 없는 종의 물음표 크기 */
const UNKNOWN_SIZE = { w: 80, h: 64 };

const STATUS_TEXT: Record<AnimalStatus, string> = { ACTIVE: '활동 중', DORMANT: '동면 중', LEFT: '떠남' };

/** 07 동물 생활실 (13:634) */
export default function AnimalRoom() {
  const { state } = useGame();
  const dim = useArkDim();
  const params = useLocalSearchParams<{ species?: string }>();
  const present = state.animals.filter((a) => a.status !== 'LEFT');
  const leftCount = state.animals.length - present.length;
  const anyDormant = present.some((a) => a.status === 'DORMANT');
  const [selectedId, setSelectedId] = useState<string | undefined>(present[0]?.id);
  const [bubble, setBubble] = useState(anyDormant ? '잠든 친구들이 있어요. 전력을 모아 볼까요?' : '모두 편안히 쉬고 있어요.');

  // 다른 화면에서 종을 지정해 들어온 경우 그 종을 선택
  useEffect(() => {
    if (!params.species) return;
    const match = [...present].reverse().find((a) => a.speciesCode === params.species);
    if (match) setSelectedId(match.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.species]);

  const selected = present.find((a) => a.id === selectedId) ?? present[0];
  const sp = speciesView(selected?.speciesCode, state.speciesExtra);
  const dormant = selected?.status === 'DORMANT';
  const leftNote = leftCount > 0 ? `\n떠난 동물 ${leftCount}마리는 다시 부화하면 돌아와요.` : '';
  const body = dormant
    ? `정전으로 잠들었어요. 방주에 ${WAKE_AT_WH} Wh가 충전되면 모두 깨어나요.${leftNote}`
    : leftCount > 0
      ? `동물을 누르면 상태와 반응을 볼 수 있어요.${leftNote}`
      : '동물을 누르면 상태와 반응을 볼 수 있어요.\n오늘도 생활실은 평온합니다.';

  return (
    <ScreenShell
      title="동물 생활실"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.72} dim={dim}>
          <At x={12} y={12}>
            <TagBadge label="동물 생활실" tone="green" width={125} />
          </At>
          <Explorer x={256} y={199} w={77} h={122} />
          {present.slice(0, SLOTS.length).map((a, i) => {
            const s = speciesView(a.speciesCode, state.speciesExtra);
            if (!s) return null;
            const size = s.art ? { w: s.art.room.w, h: s.art.room.h } : UNKNOWN_SIZE;
            const { x, y } = SLOTS[i];
            return (
              <At key={a.id} x={x} y={y} w={size.w} h={size.h}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${s.nameKo}, ${STATUS_TEXT[a.status]}`}
                  onPress={() => {
                    setSelectedId(a.id);
                    setBubble(a.status === 'DORMANT' ? `${s.nameKo}는 깊이 잠들어 있어요.` : `${s.nameKo}가 반갑게 다가와요.`);
                  }}
                  style={{ opacity: a.status === 'DORMANT' ? 0.5 : 1 }}
                >
                  {s.art ? (
                    <s.art.room.Svg width={size.w} height={size.h} />
                  ) : (
                    <UnknownAnimal width={size.w} height={size.h} />
                  )}
                </Pressable>
              </At>
            );
          })}
          <At x={67} y={88}>
            <SpeechBubble width={232} text={bubble} />
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel
          label={`방주에 머무는 동물 · ${present.length}${leftCount > 0 ? ` · 떠난 동물 ${leftCount}` : ''}`}
          heading={sp && selected ? `${sp.nameKo} · ${STATUS_TEXT[selected.status]}` : '아직 동물이 없어요'}
          headingColor={dormant ? palette.amber : palette.green}
          headingSize={20}
        >
          <PanelText body>{body}</PanelText>
          <PanelActions>
            {/* 깨우기 버튼 없음 — 팀 확정 Q10: 방주에 10Wh 충전되면 모두 깨어남 (서버 수정 5번) */}
            {dormant ? (
              <MetalButton
                variant="primary"
                label="전력 관리하기"
                onPress={() => router.navigate('/ark/power')}
              />
            ) : (
              <MetalButton
                variant="primary"
                label="이 동물 도감 보기"
                disabled={!sp}
                onPress={() => router.navigate({ pathname: '/dex', params: { species: sp?.code } })}
              />
            )}
            <MetalButton label="방주로 돌아가기" onPress={() => router.navigate('/ark')} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
