import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { metal, radius, size, type } from '@/theme/tokens';

import { MetalSurface } from './MetalSurface';
import { Rivet } from './Rivet';

type Variant = 'primary' | 'secondary';

type Props = {
  label: string;
  onPress?: () => void;
  /** primary = 호박색 주요 조작(13:152), secondary = 보조 조작(13:156) */
  variant?: Variant;
  disabled?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function MetalButton({
  label,
  onPress,
  variant = 'secondary',
  disabled = false,
  height = size.button,
  style,
  accessibilityHint,
}: Props) {
  const t = metal[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [{ height, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}
    >
      <MetalSurface from={t.from} to={t.to} border={t.border} radius={radius.button} style={styles.fill}>
        <Text style={[type.button, { color: t.text }]} numberOfLines={1}>
          {label}
        </Text>
        <Rivet side="left" />
        <Rivet side="right" />
      </MetalSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
