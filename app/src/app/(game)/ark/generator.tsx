import { router } from 'expo-router';
import { useState } from 'react';

import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SpeechBubble, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { DATA_SOURCE } from '@/config';
import { CRANK_TAPS, CRANK_WH } from '@/features/ark/crank';
import { useArkDim } from '@/features/ark/useArkStage';
import { useArkActions } from '@/features/sync/ArkSyncProvider';
import { useGame } from '@/store/game';
import { palette } from '@/theme/tokens';

import Generator from '../../../../assets/figma/props/generator.svg';

/**
 * 수동 발전 (Figma에 없음 — Q15: 기존 금속 컴포넌트로 구성)
 * 버튼을 CRANK_TAPS번 누르면 1회 완료 → +2Wh. 하루 10회 (Q11, N5)
 */
export default function ManualGenerator() {
  const { state } = useGame();
  const { crank } = useArkActions();
  const dim = useArkDim();
  const { usedToday, dailyLimit } = state.power.manualCharge;
  const [taps, setTaps] = useState(0);
  const [sending, setSending] = useState(false);
  const [bubble, setBubble] = useState('크랭크를 힘껏\n돌려 볼까요?');

  const doneToday = usedToday >= dailyLimit;
  const serverPending = DATA_SOURCE === 'server';

  const onTap = async () => {
    if (sending || doneToday) return;
    const next = taps + 1;
    if (next < CRANK_TAPS) {
      setTaps(next);
      if (next === Math.floor(CRANK_TAPS / 2)) setBubble('절반 왔어요!\n조금만 더!');
      return;
    }
    setTaps(CRANK_TAPS);
    if (serverPending) {
      // 서버에 수동 발전 API가 아직 없음 (docs/서버_수정요청.md 9번)
      setBubble('발전기가 돌았지만\n서버 연결 준비 중이에요.');
      setTaps(0);
      return;
    }
    setSending(true);
    const charged = await crank();
    setSending(false);
    setTaps(0);
    setBubble(charged !== null ? `전력 +${charged} Wh\n충전 완료!` : '충전에 실패했어요.\n다시 돌려 주세요.');
  };

  const label = doneToday
    ? '오늘은 다 돌렸어요'
    : sending
      ? '충전 중…'
      : `크랭크 돌리기 (${taps} / ${CRANK_TAPS})`;

  return (
    <ScreenShell
      title="수동 발전"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.7} dim={dim}>
          <At x={12} y={12}>
            <TagBadge label="수동 발전기" width={108} />
          </At>
          <At x={264} y={12}>
            <TagBadge label={`${state.power.wh} Wh`} tone={state.power.wh > 0 ? 'green' : 'red'} width={90} />
          </At>
          <At x={40} y={150} w={160} h={175}>
            <Generator width={160} height={175} />
          </At>
          <Explorer x={235} y={199} w={88} h={140} />
          <At x={150} y={70}>
            <SpeechBubble width={190} text={bubble} />
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel
          label={`오늘 수동 발전 ${usedToday} / ${dailyLimit}회`}
          heading={doneToday ? '내일 다시 돌릴 수 있어요' : `한 번 돌리면 +${CRANK_WH} Wh`}
          headingSize={20}
        >
          <PanelText>
            {serverPending
              ? '서버 기능 준비 중 · 지금은 충전되지 않아요'
              : `버튼을 ${CRANK_TAPS}번 누르면 1회 완료 · 절전 중에도 쓸 수 있어요`}
          </PanelText>
          <PanelGauge ratio={taps / CRANK_TAPS} color={palette.amber} />
          <PanelActions>
            <MetalButton
              variant="primary"
              label={label}
              disabled={doneToday || sending}
              accessibilityHint={doneToday ? '하루 횟수를 모두 썼어요' : `${CRANK_TAPS}번 누르면 전력 ${CRANK_WH} Wh가 충전돼요`}
              onPress={onTap}
            />
            <MetalButton label="방주로 돌아가기" onPress={() => router.back()} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}
