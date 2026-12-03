import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MetalButton, MetalToggle } from '@/components/metal';
import { DATA_SOURCE } from '@/config';
import { findRegion } from '@/data/regions';
import { useGame, type Settings as SettingsState } from '@/store/game';
import { font, palette } from '@/theme/tokens';

const GROUP = { bg: '#182014', border: '#414E33' } as const;
const PROVIDER_NAME = { kakao: '카카오', naver: '네이버', google: '구글' } as const;

/** 09 환경 설정 (23:440) */
export default function Settings() {
  const { state, dispatch } = useGame();
  const s = state.settings;
  const set = (key: keyof SettingsState) => (value: boolean) => dispatch({ type: 'setSetting', key, value });
  const region = findRegion(state.region.code);
  const provider = state.session.provider ? PROVIDER_NAME[state.session.provider] : '없음';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <MetalButton label="이전" height={44} style={{ width: 64 }} onPress={() => router.back()} />
        <Text style={styles.title} accessibilityRole="header">
          환경 설정
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Group title="소리·반응">
          <ToggleRow label="배경음" value={s.bgm} onChange={set('bgm')} />
          <ToggleRow label="효과음" value={s.sfx} onChange={set('sfx')} />
          <ToggleRow label="진동" value={s.vibration} onChange={set('vibration')} />
        </Group>
        <Group title="알림">
          <ToggleRow label="전력 부족 알림" value={s.notifyLowPower} onChange={set('notifyLowPower')} />
          <ToggleRow label="복원 완료 알림" value={s.notifyRestore} onChange={set('notifyRestore')} />
          <ToggleRow label="야간 알림 제한" value={s.quietHours} onChange={set('quietHours')} />
        </Group>
        <Group title="연동 관리">
          <LinkRow
            label="걸음 기록 연동"
            value="권한 확인"
            onPress={() => router.push({ pathname: '/onboarding/permissions', params: { from: 'settings' } })}
          />
          <LinkRow
            label="날씨 지역"
            value={region ? region.short : '지역 설정'}
            onPress={() => router.push({ pathname: '/onboarding/region', params: { from: 'settings' } })}
          />
          {/* 개발 빌드 + 목업 preview(시연·테스터용 상태 시나리오)에서 보임. 실제 서버 배포에서는 숨김 */}
          {__DEV__ || DATA_SOURCE === 'mock' ? (
            <LinkRow label="서버·걸음 연결 확인 (개발용)" value="열기" onPress={() => router.push('/dev/health')} />
          ) : null}
        </Group>
        <Group title="계정·도움말">
          <LinkRow
            label="연결된 소셜 계정"
            value="확인"
            onPress={() => Alert.alert('연결된 소셜 계정', `${provider} 계정으로 로그인되어 있습니다.`)}
          />
          <LinkRow
            label="로그아웃"
            value="로그인 화면"
            onPress={() => {
              dispatch({ type: 'logout' });
              router.dismissAll();
              router.replace('/login');
            }}
          />
        </Group>
      </ScrollView>

      <View style={styles.footer}>
        <MetalButton label="게임으로 돌아가기" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <MetalToggle value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

function LinkRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>
        {value}
        {'  ›'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  title: { fontFamily: font.bold, fontSize: 22, lineHeight: 31, color: palette.amber },
  body: { paddingHorizontal: 16, gap: 12, paddingBottom: 12 },
  group: {
    backgroundColor: GROUP.bg,
    borderColor: GROUP.border,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  groupTitle: { fontFamily: font.bold, fontSize: 13, lineHeight: 18, color: palette.amber },
  row: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLabel: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: palette.textOnSecondary },
  rowValue: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: palette.textMuted },
  footer: { padding: 16 },
});
