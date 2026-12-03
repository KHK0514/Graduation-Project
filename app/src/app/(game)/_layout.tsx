import { Tabs } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArkAlertBanner } from '@/components/hud/ArkAlertBanner';
import { StatusHud } from '@/components/hud/StatusHud';
import type { StepsStatus } from '@/components/hud/status';
import { MetalTabBar } from '@/components/metal';
import { useArkActions } from '@/features/sync/ArkSyncProvider';
import { useGame, type GameState } from '@/store/game';
import { font, palette } from '@/theme/tokens';

export default function GameLayout() {
  return <GameShell />;
}

function stepsStatus(s: GameState): StepsStatus {
  if (s.sync.kind === 'syncing') return { kind: 'syncing', steps: s.todaySteps };
  if (s.stepFail === 'NO_PERMISSION' || s.stepPermission === 'denied') return { kind: 'noPermission' };
  if (s.stepFail) return { kind: 'failed' };
  return { kind: 'counted', steps: s.todaySteps };
}

function GameShell() {
  const insets = useSafeAreaInsets();
  const { state } = useGame();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusHud
        power={{ kind: 'ok', powerWh: state.power.wh, capacityWh: state.power.capacityWh }}
        steps={stepsStatus(state)}
        weather={state.weather}
      />
      <SyncNotice />
      <ArkAlertBanner />
      <Tabs
        tabBar={(props) => <MetalTabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.void } }}
      >
        <Tabs.Screen name="ark" options={{ title: '방주' }} />
        <Tabs.Screen name="explore" options={{ title: '탐색' }} />
        <Tabs.Screen name="animals" options={{ title: '동물' }} />
        <Tabs.Screen name="dex" options={{ title: '도감' }} />
      </Tabs>
    </View>
  );
}

/** 서버 연결 실패 시에만 나타나는 한 줄 안내 (읽기 전용 상태 표시) */
function SyncNotice() {
  const { state } = useGame();
  const { syncNow } = useArkActions();
  if (state.sync.kind !== 'offline' && state.sync.kind !== 'error') return null;
  const offline = state.sync.kind === 'offline';
  return (
    <Pressable
      onPress={() => syncNow()}
      accessibilityRole="button"
      accessibilityHint="다시 정산을 시도합니다"
      style={[styles.notice, { borderColor: offline ? palette.amber : palette.red }]}
    >
      <Text style={[styles.noticeText, { color: offline ? palette.amber : palette.red }]} numberOfLines={1}>
        {offline ? '서버에 연결할 수 없어 마지막 상태를 보여 줘요 · 다시 시도' : `정산 실패: ${state.sync.message} · 다시 시도`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.void,
  },
  notice: {
    marginHorizontal: 12,
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 3,
    backgroundColor: palette.tagBg,
  },
  noticeText: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
});
