import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { ArkView } from '../api';
import { C, STATUS_META } from '../theme';

export function EnergyPanel({ view }: { view: ArkView }) {
  const { ark, weather } = view;
  const meta = STATUS_META[ark.status];
  const width = useRef(new Animated.Value(ark.percent)).current;

  useEffect(() => {
    Animated.timing(width, { toValue: ark.percent, duration: 700, useNativeDriver: false }).start();
  }, [ark.percent, width]);

  const perHour = 1 * weather.consumeRate * (ark.powerSaving ? 0.5 : 1);
  const hoursLeft = perHour > 0 ? ark.energyWh / perHour : 0;

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.label}>ARK POWER</Text>
        <View style={[styles.badge, { borderColor: meta.color }]}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
        </View>
      </View>

      <Text style={styles.energy}>
        <Text style={{ color: meta.color }}>{ark.energyWh.toFixed(1)}</Text>
        <Text style={styles.max}> / {ark.maxWh} Wh</Text>
      </Text>

      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor: meta.color,
              width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
            },
          ]}
        />
        <View style={[styles.mark, { left: '30%' }]} />
      </View>

      <View style={styles.row}>
        <Text style={styles.small}>
          유지비 {perHour.toFixed(2)} Wh/시간{ark.powerSaving ? ' · 절전' : ''}
        </Text>
        <Text style={styles.small}>
          {ark.status === 'BLACKOUT' ? '부화 정지 · 조명 꺼짐' : `약 ${Math.floor(hoursLeft)}시간 버틸 수 있음`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'rgba(37,43,34,0.92)',
    borderColor: C.line,
    borderWidth: 1.5,
    borderRadius: 6,
    padding: 14,
    gap: 8,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: C.amber, fontSize: 12, letterSpacing: 2, fontWeight: '700' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  energy: { fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'] },
  max: { fontSize: 16, color: C.sub, fontWeight: '500' },
  track: { height: 12, backgroundColor: '#141915', borderRadius: 2, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  fill: { height: '100%' },
  mark: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(233,180,76,0.6)' },
  small: { color: C.sub, fontSize: 12 },
});
