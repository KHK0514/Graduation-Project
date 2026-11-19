/**
 * 시연 패널 — 교수님 앞에서 실제로 걷거나 하루를 기다릴 수 없으므로.
 * 화면 상단 제목을 길게 누르거나 오른쪽 아래 'DEMO' 버튼으로 연다.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WeatherType } from '../api';
import * as steps from '../stepService';
import { C } from '../theme';

const WEATHERS: { type: WeatherType; label: string }[] = [
  { type: 'CLEAR', label: '맑음' },
  { type: 'CLOUDY', label: '흐림' },
  { type: 'RAIN', label: '비' },
  { type: 'SNOW', label: '눈' },
  { type: 'HEAT', label: '폭염' },
  { type: 'ALERT', label: '경보' },
];

interface Props {
  current: WeatherType;
  onClose: () => void;
  addSteps: (n: number) => void;
  advance: (h: number) => void;
  energy: (wh: number) => void;
  weather: (t: WeatherType) => void;
  reset: () => void;
}

export function DebugPanel(p: Props) {
  const [mode, setModeState] = useState(steps.getMode());
  const toggleMode = () => {
    const next = mode === 'mock' ? 'health-connect' : 'mock';
    steps.setMode(next);
    setModeState(next);
  };

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Text style={styles.title}>DEMO CONTROL · 시연 패널</Text>
        <Pressable onPress={p.onClose} hitSlop={12}>
          <Text style={styles.close}>닫기</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ gap: 12 }}>
        <Group label="걸음 (100보 = 1Wh)">
          <Btn text="+1,000보" onPress={() => p.addSteps(1000)} color={C.green} />
          <Btn text="+5,000보" onPress={() => p.addSteps(5000)} color={C.green} />
          <Btn text="+15,000보" onPress={() => p.addSteps(15000)} color={C.green} />
        </Group>
        <Group label="시간 경과 (유지비 1Wh/시간)">
          <Btn text="+6시간" onPress={() => p.advance(6)} />
          <Btn text="+1일" onPress={() => p.advance(24)} />
          <Btn text="+3일" onPress={() => p.advance(72)} />
        </Group>
        <Group label="전력 바로 설정">
          <Btn text="150Wh" onPress={() => p.energy(150)} />
          <Btn text="50Wh" onPress={() => p.energy(50)} />
          <Btn text="5Wh" onPress={() => p.energy(5)} />
          <Btn text="0Wh" onPress={() => p.energy(0)} color={C.red} />
        </Group>
        <Group label="날씨 (소모·보너스 배율)">
          {WEATHERS.map((w) => (
            <Btn key={w.type} text={w.label} onPress={() => p.weather(w.type)} active={p.current === w.type} />
          ))}
        </Group>
        <Group label="걸음 데이터 출처">
          <Btn
            text={mode === 'mock' ? '가짜 걸음 (Mock)' : 'Health Connect'}
            onPress={toggleMode}
            active
          />
        </Group>
        <Group label="처음부터 다시">
          <Btn text="초기화 (120Wh, 동물 2마리)" onPress={p.reset} color={C.red} />
        </Group>
      </ScrollView>
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.group}>{label}</Text>
      <View style={styles.btns}>{children}</View>
    </View>
  );
}

function Btn({ text, onPress, color = C.olive, active = false }: { text: string; onPress: () => void; color?: string; active?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { borderColor: active ? C.amber : color },
        active && { backgroundColor: 'rgba(233,180,76,0.18)' },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text style={styles.btnText}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    maxHeight: '62%',
    backgroundColor: 'rgba(20,25,21,0.97)',
    borderColor: C.amber,
    borderWidth: 1.5,
    borderRadius: 6,
    padding: 14,
    gap: 10,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: C.amber, fontWeight: '800', letterSpacing: 1 },
  close: { color: C.sub, fontWeight: '700' },
  group: { color: C.sub, fontSize: 12 },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btn: { borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { color: C.text, fontWeight: '700', fontSize: 13 },
});
