import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { metal, palette, radius, size, space, type } from '@/theme/tokens';

import { MetalSurface } from './MetalSurface';
import { Rivet } from './Rivet';

/** 하단 금속 메뉴 (13:249) — 하단 메뉴(13:160) / 하단 선택 메뉴(13:164) */
export function MetalTabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const focused = state.index === index;
        const t = focused ? metal.tabActive : metal.tab;

        const onPress = () => {
          if (!focused) navigateToTab(route.key);
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.item}
          >
            <MetalSurface from={t.from} to={t.to} border={t.border} radius={radius.button} style={styles.fill}>
              <Text style={[type.button, { color: t.text }]}>{label}</Text>
              <Rivet side="left" />
              <Rivet side="right" />
            </MetalSurface>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: space.tabGap,
    paddingTop: 8,
    paddingHorizontal: space.screenX,
    backgroundColor: palette.void,
  },
  item: {
    flex: 1,
    height: size.tab,
  },
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
