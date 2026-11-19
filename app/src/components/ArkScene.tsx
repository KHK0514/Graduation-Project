/**
 * 방주 내부 배경 + 상태별 조명 연출
 *  NORMAL     : 은은한 조명
 *  LOW_POWER  : 어두워지고 전등이 불규칙하게 깜빡임
 *  BLACKOUT   : 거의 암전, 붉은 비상등이 천천히 맥동
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageBackground, StyleSheet, View } from 'react-native';
import type { ArkStatus } from '../api';
import { STATUS_META } from '../theme';

const BG = require('../../assets/bunker.jpg');
const EXPLORER = require('../../assets/explorer.png');

export function ArkScene({ status, children }: { status: ArkStatus; children?: React.ReactNode }) {
  const dim = useRef(new Animated.Value(STATUS_META[status].overlay)).current;
  const flicker = useRef(new Animated.Value(0)).current;
  const alarm = useRef(new Animated.Value(0)).current;

  // 상태가 바뀌면 조명을 서서히 전환 (회복할 때 불이 다시 들어오는 연출)
  useEffect(() => {
    Animated.timing(dim, {
      toValue: STATUS_META[status].overlay,
      duration: status === 'NORMAL' ? 1600 : 900,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [status, dim]);

  useEffect(() => {
    flicker.setValue(0);
    alarm.setValue(0);
    let loop: Animated.CompositeAnimation | null = null;
    if (status === 'LOW_POWER') {
      const blink = (v: number, d: number) =>
        Animated.timing(flicker, { toValue: v, duration: d, useNativeDriver: true });
      loop = Animated.loop(
        Animated.sequence([
          Animated.delay(2200),
          blink(0.45, 60),
          blink(0, 80),
          blink(0.3, 50),
          blink(0, 120),
          Animated.delay(1400),
          blink(0.5, 70),
          blink(0, 200),
        ]),
      );
    } else if (status === 'BLACKOUT') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(alarm, { toValue: 1, duration: 1100, useNativeDriver: true }),
          Animated.timing(alarm, { toValue: 0, duration: 1100, useNativeDriver: true }),
        ]),
      );
    }
    loop?.start();
    return () => loop?.stop();
  }, [status, flicker, alarm]);

  return (
    <ImageBackground source={BG} style={StyleSheet.absoluteFill} resizeMode="cover">
      <Image source={EXPLORER} style={styles.explorer} resizeMode="contain" />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark, { opacity: dim }]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark, { opacity: flicker }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.alarm,
          { opacity: alarm.interpolate({ inputRange: [0, 1], outputRange: [0.04, 0.22] }) },
        ]}
      />
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  explorer: { position: 'absolute', left: -10, bottom: 150, width: '58%', height: '46%' },
  dark: { backgroundColor: '#050705' },
  alarm: { backgroundColor: '#C65A4B' },
});
