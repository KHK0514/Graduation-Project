import { StyleSheet, Text, View } from 'react-native';

import { SegmentBar } from '@/components/metal';
import { gauge, palette, radius, size, space, type } from '@/theme/tokens';

import {
  powerGauge,
  stepsGauge,
  weatherGauge,
  type GaugeView,
  type PowerStatus,
  type StepsStatus,
  type WeatherStatus,
} from './status';

type Props = {
  power: PowerStatus;
  steps: StepsStatus;
  weather: WeatherStatus;
};

/** 상단 생존 계기판 (13:182) — 전력·오늘 걸음·날씨만 표시 */
export function StatusHud({ power, steps, weather }: Props) {
  return (
    <View style={styles.row}>
      <GaugeCard view={powerGauge(power)} />
      <GaugeCard view={stepsGauge(steps)} />
      <GaugeCard view={weatherGauge(weather)} />
    </View>
  );
}

function GaugeCard({ view }: { view: GaugeView }) {
  return (
    <View style={styles.card} accessible accessibilityLabel={view.a11y}>
      <View style={styles.values}>
        <Text style={[type.gaugeLabel, { color: palette.textMuted }]} numberOfLines={1}>
          {view.label}
        </Text>
        <Text style={[type.gaugeValue, { color: view.color }]} numberOfLines={1}>
          {view.value}
        </Text>
      </View>
      <SegmentBar
        ratio={view.ratio}
        color={view.color}
        offColor={gauge.segmentOff}
        segments={gauge.segments}
        height={7}
        gap={2}
        background={gauge.barBg}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space.gap,
    paddingTop: 4,
    paddingBottom: 8,
    paddingHorizontal: space.screenX,
    backgroundColor: palette.void,
  },
  card: {
    flex: 1,
    height: size.gaugeCard.h,
    padding: 7,
    gap: 5,
    backgroundColor: gauge.bg,
    borderColor: gauge.border,
    borderWidth: 1,
    borderRadius: radius.gauge,
    overflow: 'hidden',
  },
  values: {
    height: 17,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
});
