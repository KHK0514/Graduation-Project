import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MetalButton, MetalPanel, PanelActions, PanelGauge, PanelText } from '@/components/metal';
import { At, Explorer, SCENES, SceneCanvas, SceneCard, TagBadge } from '@/components/scene';
import { ScreenShell } from '@/components/ScreenShell';
import { STAGE_TAG, TONE_COLOR } from '@/features/ark/powerStage';
import { useArkDim, useArkStage } from '@/features/ark/useArkStage';
import { useArkActions } from '@/features/sync/ArkSyncProvider';
import { useGame } from '@/store/game';
import { palette, type } from '@/theme/tokens';

import Generator from '../../../../assets/figma/props/generator.svg';

/** 02 전력 제어 (13:254) */
export default function PowerControl() {
  const { state } = useGame();
  const { setPowerSaving } = useArkActions();
  const { wh, capacityWh, reserveWh, reserveCapWh, powerSave } = state.power;
  const info = useArkStage();
  const dim = useArkDim();
  const stage = STAGE_TAG[info.stage];
  const pct = Math.round((wh / capacityWh) * 100);
  const headingColor = TONE_COLOR[stage.tone];
  const incubating = state.incubator.injectedWh > 0;
  const blackout = wh <= 0;

  return (
    <ScreenShell
      title="전력 제어"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.68} dim={dim}>
          <At x={23} y={15}>
            <SceneCard width={320} height={132}>
              <Text style={[type.cardTitle, { color: palette.amber }]}>시설 전력 분배</Text>
              <Row label="방주 유지" value={stage.label} color={headingColor} />
              <Row
                label="생명 복원"
                value={blackout ? '방전으로 정지' : powerSave ? '절전으로 정지' : incubating ? '전력 주입 대기' : '대기'}
                color={blackout ? palette.red : powerSave ? palette.gray : palette.amber}
              />
              <Row
                label="절전 상태"
                value={`${powerSave ? '사용 중' : '사용 안 함'}  ›`}
                color={powerSave ? palette.amber : palette.textMuted}
                onPress={() => setPowerSaving(!powerSave)}
                hint={powerSave ? '절전 모드를 끕니다' : '절전 모드를 켭니다. 유지비가 절반이 되고 부화·탐색이 멈춥니다'}
              />
            </SceneCard>
          </At>
          <At x={26} y={159}>
            <TagBadge label={wh > 0 ? '전력 공급 중' : '공급 중단'} tone={wh > 0 ? 'green' : 'red'} width={129} />
          </At>
          <At x={28} y={185} w={140} h={153}>
            <Generator width={140} height={153} />
          </At>
          <Explorer x={221} y={198} w={88} h={140} />
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="방주 전력 저장량" heading={`${wh} Wh · ${stage.summary}`} headingColor={headingColor} headingSize={22}>
          {/* N1 임시: 보관 전력은 이 화면에만 표시 */}
          <PanelText>
            저장 전력 {pct}%{'  /  '}보관 전력 {reserveWh} / {reserveCapWh} Wh
          </PanelText>
          <PanelGauge ratio={wh / capacityWh} color={headingColor} />
          <PanelActions>
            <MetalButton
              variant="primary"
              label="부화기에 전력 보내기"
              onPress={() => router.push('/ark/incubator')}
            />
            <MetalButton label="방주로 돌아가기" onPress={() => router.back()} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}

function Row({
  label,
  value,
  color,
  onPress,
  hint,
}: {
  label: string;
  value: string;
  color: string;
  onPress?: () => void;
  hint?: string;
}) {
  const content = (
    <>
      <Text style={[type.cardRow, { color: palette.textOnSecondary }]}>{label}</Text>
      <Text style={[type.cardTitle, { color }]}>{value}</Text>
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      accessibilityHint={hint}
      hitSlop={8}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { height: 24, flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
});
