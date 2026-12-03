import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MetalButton, MetalPanel, PanelActions, PanelText } from '@/components/metal';
import { At, SCENES, SceneCanvas, SceneCard } from '@/components/scene';
import { UnknownAnimal } from '@/components/scene/UnknownAnimal';
import { ScreenShell } from '@/components/ScreenShell';
import { speciesView, type SpeciesView } from '@/data/speciesView';
import { useGame } from '@/store/game';
import { font, palette } from '@/theme/tokens';

const SLOT = { bg: '#111A11', border: '#425336', unknown: '#53614A' } as const;

/** 08 복원 도감 (13:710) — 1차 15종(Q4), 이탈해도 기록 유지 */
export default function Dex() {
  const { state } = useGame();
  const params = useLocalSearchParams<{ species?: string }>();
  // 앱 그림이 있는 종을 앞에, 서버에만 있는 종은 뒤에
  const restored = Object.keys(state.dex)
    .map((code) => speciesView(code, state.speciesExtra))
    .filter((s): s is SpeciesView => !!s)
    .sort((a, b) => Number(!a.art) - Number(!b.art));
  const total = Math.max(state.dexTotal, restored.length);
  const [selected, setSelected] = useState<string | undefined>(restored[0]?.code);

  useEffect(() => {
    if (params.species && state.dex[params.species]) setSelected(params.species);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.species]);

  const sp = speciesView(selected ?? restored[0]?.code, state.speciesExtra);
  const inArk = state.animals.some((a) => a.speciesCode === sp?.code && a.status === 'ACTIVE');
  const count = sp ? state.dex[sp.code]?.count ?? 0 : 0;
  const slots: (SpeciesView | null)[] = [...restored, ...Array(Math.max(0, total - restored.length)).fill(null)];

  return (
    <ScreenShell
      title="복원 도감"
      scene={
        <SceneCanvas background={SCENES.ark} backgroundOpacity={0.24}>
          <At x={18} y={20}>
            <SceneCard width={330} height={314} border="#687558" gap={10} style={styles.terminal}>
              <Text style={styles.count}>
                복원 기록{'  '}
                {restored.length} / {total}
              </Text>
              <ScrollView style={styles.scroll} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
                {slots.map((s, i) =>
                  s ? (
                    <Pressable
                      key={s.code}
                      onPress={() => setSelected(s.code)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: s.code === sp?.code }}
                      accessibilityLabel={s.nameKo}
                      style={[styles.slot, s.code === sp?.code && { borderColor: palette.amber }]}
                    >
                      {s.art ? (
                        <s.art.dex.Svg width={s.art.dex.w} height={s.art.dex.h} />
                      ) : (
                        <UnknownAnimal width={77} height={62} />
                      )}
                      <Text
                        style={[styles.slotLabel, { color: s.code === sp?.code ? palette.amber : palette.textMuted }]}
                        numberOfLines={1}
                      >
                        {s.nameKo}
                      </Text>
                    </Pressable>
                  ) : (
                    <View key={`unknown-${i}`} style={styles.slot} accessibilityLabel="미발견">
                      <Text style={styles.unknown}>?</Text>
                      <Text style={[styles.slotLabel, { color: palette.textMuted }]}>미발견</Text>
                    </View>
                  ),
                )}
              </ScrollView>
            </SceneCard>
          </At>
        </SceneCanvas>
      }
      panel={
        <MetalPanel label="선택한 복원 기록" heading={sp?.nameKo ?? '복원 기록 없음'} headingSize={22}>
          <PanelText body>
            {sp
              ? `${sp.description} ${inArk ? '현재 방주에서 활동 중이에요.' : '지금은 방주에 없지만 기록은 남아 있어요.'}${count > 1 ? ` (복원 ${count}회)` : ''}`
              : '부화기에서 첫 생명을 복원해 보세요.'}
          </PanelText>
          <PanelActions>
            <MetalButton
              variant="primary"
              label="동물 생활실로"
              disabled={!inArk}
              onPress={() => router.navigate({ pathname: '/animals', params: { species: sp?.code } })}
            />
            <MetalButton label="방주로 돌아가기" onPress={() => router.navigate('/ark')} />
          </PanelActions>
        </MetalPanel>
      }
    />
  );
}

const styles = StyleSheet.create({
  terminal: { paddingTop: 15 },
  count: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: palette.green },
  scroll: { alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  slot: {
    width: 96,
    height: 115,
    padding: 7,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SLOT.bg,
    borderColor: SLOT.border,
    borderWidth: 1,
    borderRadius: 2,
  },
  slotLabel: { fontFamily: font.regular, fontSize: 10, lineHeight: 14 },
  unknown: { fontFamily: font.bold, fontSize: 36, lineHeight: 50, color: SLOT.unknown },
});
