/**
 * 현실과 동기화된 디스토피아 생존게임 — 데모 앱
 * 핵심 루프: 걸음 → 전력(Wh) → 방주 유지 → 부족하면 페널티 → 다시 걸으면 회복
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { AnimalCard } from './src/components/AnimalCard';
import { ArkScene } from './src/components/ArkScene';
import { DebugPanel } from './src/components/DebugPanel';
import { EnergyPanel } from './src/components/EnergyPanel';
import { SettleModal } from './src/components/SettleModal';
import { openInstallPage } from './src/stepService';
import { C } from './src/theme';
import { useArk } from './src/useArk';

const TOP = (StatusBar.currentHeight ?? 24) + 10;

export default function App() {
  const ark = useArk();
  const [demoOpen, setDemoOpen] = useState(false);
  const v = ark.view;

  // 첫 접속 전
  if (!v) {
    return (
      <View style={styles.boot}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <Text style={styles.bootTitle}>ARK TERMINAL</Text>
        {ark.error ? (
          <>
            <Text style={styles.bootError}>{ark.error}</Text>
            <Text style={styles.bootHint}>서버가 켜져 있는지, src/config.ts의 주소가 맞는지 확인하세요.</Text>
            <Pressable style={styles.primary} onPress={() => ark.syncNow()}>
              <Text style={styles.primaryText}>다시 연결</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator color={C.amber} />
            <Text style={styles.bootHint}>방주에 접속하는 중…</Text>
          </>
        )}
      </View>
    );
  }

  const blackout = v.ark.status === 'BLACKOUT';
  const visibleAnimals = v.animals;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <ArkScene status={v.ark.status}>
        <View style={[styles.screen, { paddingTop: TOP }]}>
          {/* 상단: 제목(길게 누르면 시연 패널), 날씨, 도감 */}
          <View style={styles.header}>
            <Pressable onLongPress={() => setDemoOpen(true)} delayLongPress={600}>
              <Text style={styles.eyebrow}>SECTOR 07 · ARK #001</Text>
              <Text style={styles.title}>{v.user.nickname}의 방주</Text>
            </Pressable>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  {v.weather.label} · 소모 ×{v.weather.consumeRate} · 걸음 ×{v.weather.stepBonusRate}
                </Text>
              </View>
              <Text style={styles.codex}>
                도감 {v.codex.discovered}/{v.codex.total} · 누적 {v.user.totalSteps.toLocaleString()}보
              </Text>
            </View>
          </View>

          <EnergyPanel view={v} />

          {/* 안내 배너 */}
          {ark.error && (
            <Banner color={C.red} text={`${ark.error} 마지막 상태를 표시하고 있어요.`} action="다시 시도" onPress={() => ark.syncNow()} />
          )}
          {ark.stepNotice?.reason === 'NO_PERMISSION' && (
            <Banner
              color={C.amber}
              text="걸음 권한이 없어 걸음 없이 정산했어요."
              action="권한 허용"
              onPress={ark.requestStepPermission}
            />
          )}
          {(ark.stepNotice?.reason === 'NOT_INSTALLED' || ark.stepNotice?.reason === 'UPDATE_REQUIRED') && (
            <Banner
              color={C.amber}
              text={ark.stepNotice.reason === 'NOT_INSTALLED' ? 'Health Connect 앱 설치가 필요해요.' : 'Health Connect 업데이트가 필요해요.'}
              action="설치"
              onPress={openInstallPage}
            />
          )}
          {v.weather.type === 'ALERT' && (
            <Banner color={C.blue} text="기상 경보: 대피 모드. 실내 걸음에도 보너스가 적용되고 유지비는 오르지 않아요." />
          )}

          {/* 정전 연출 */}
          {blackout && (
            <View style={styles.blackout}>
              <Text style={styles.blackoutTitle}>POWER OFFLINE</Text>
              <Text style={styles.blackoutText}>부화가 멈추고 조명이 꺼졌습니다.{'\n'}걸으면 즉시 복구됩니다.</Text>
            </View>
          )}

          <View style={{ flex: 1 }} />

          {/* 보유 동물 */}
          <View style={styles.animals}>
            {visibleAnimals.map((a) => (
              <AnimalCard key={a.id} animal={a} canWake={v.ark.energyWh >= 10 && !ark.busy} onWake={() => ark.wake(a.id)} />
            ))}
          </View>

          {/* 하단 조작 */}
          <View style={styles.bottom}>
            <Pressable
              style={({ pressed }) => [styles.primary, { flex: 1 }, pressed && { opacity: 0.8 }]}
              onPress={() => ark.syncNow({ forceSummary: true })}
              disabled={ark.busy}
            >
              {ark.busy ? <ActivityIndicator color={C.bg} /> : <Text style={styles.primaryText}>걸음 동기화</Text>}
            </Pressable>
            <View style={styles.saving}>
              <Text style={styles.savingText}>절전</Text>
              <Switch
                value={v.ark.powerSaving}
                onValueChange={ark.togglePowerSaving}
                trackColor={{ false: C.olive, true: C.blue }}
                thumbColor={C.text}
              />
            </View>
            <Pressable style={styles.demo} onPress={() => setDemoOpen((o) => !o)}>
              <Text style={styles.demoText}>DEMO</Text>
            </Pressable>
          </View>
        </View>
      </ArkScene>

      {demoOpen && (
        <DebugPanel
          current={v.weather.type}
          onClose={() => setDemoOpen(false)}
          addSteps={ark.debug.addSteps}
          advance={ark.debug.advance}
          energy={ark.debug.energy}
          weather={ark.debug.weather}
          reset={ark.debug.reset}
        />
      )}
      <SettleModal summary={ark.summary} onClose={ark.closeSummary} />
    </View>
  );
}

function Banner({ color, text, action, onPress }: { color: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <View style={[styles.banner, { borderColor: color }]}>
      <Text style={[styles.bannerText, { color }]}>{text}</Text>
      {action && (
        <Pressable onPress={onPress} hitSlop={8}>
          <Text style={[styles.bannerAction, { color }]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 14, paddingBottom: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  eyebrow: { color: C.amber, fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },
  chip: { backgroundColor: 'rgba(48,56,45,0.9)', borderColor: C.olive, borderWidth: 1, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { color: C.text, fontSize: 11, fontWeight: '600' },
  codex: { color: C.sub, fontSize: 11 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(20,25,21,0.9)',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '600' },
  bannerAction: { fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  blackout: { alignItems: 'center', marginTop: 24, gap: 6 },
  blackoutTitle: { color: C.red, fontSize: 30, fontWeight: '900', letterSpacing: 4 },
  blackoutText: { color: C.sub, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  animals: { gap: 8, width: '62%', alignSelf: 'flex-end' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primary: { backgroundColor: C.amber, borderRadius: 4, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center' },
  primaryText: { color: C.bg, fontWeight: '900', fontSize: 16 },
  saving: { alignItems: 'center', backgroundColor: 'rgba(37,43,34,0.92)', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
  savingText: { color: C.sub, fontSize: 10 },
  demo: { borderColor: C.dim, borderWidth: 1, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 14 },
  demoText: { color: C.dim, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  boot: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  bootTitle: { color: C.amber, fontSize: 22, fontWeight: '900', letterSpacing: 4 },
  bootError: { color: C.red, fontSize: 15, fontWeight: '700' },
  bootHint: { color: C.sub, fontSize: 13, textAlign: 'center' },
});
