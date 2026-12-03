/**
 * 상단 상태 표시창 상태 → 색·문구·막대 매핑
 * 기준: Figma "상단 상태 표시창 · 색상 기준"(16:186)
 * 원칙: 색만으로 의미를 전달하지 않고 문구를 함께 바꾼다. 권한 없음·조회 실패는 0으로 표시하지 않는다.
 */
import { palette } from '@/theme/tokens';

export type GaugeView = {
  label: string;
  value: string;
  color: string;
  /** 0~1 막대 채움 */
  ratio: number;
  /** 스크린 리더용 설명 */
  a11y: string;
};

// ── 전력 ────────────────────────────────────────────
export type PowerStatus =
  | { kind: 'ok'; powerWh: number; capacityWh: number }
  | { kind: 'unknown' };

/** 전력 부족 기준 30% (기획서, Q2 확정) */
export const LOW_POWER_RATIO = 0.3;

export function powerGauge(s: PowerStatus): GaugeView {
  if (s.kind === 'unknown') {
    return { label: '전력', value: '확인 중', color: palette.gray, ratio: 3 / 13, a11y: '전력 확인 중' };
  }
  const ratio = s.capacityWh > 0 ? s.powerWh / s.capacityWh : 0;
  const pct = Math.round(ratio * 100);
  if (s.powerWh <= 0) {
    return { label: '전력', value: '0%', color: palette.red, ratio: 0, a11y: '전력 방전' };
  }
  if (ratio <= LOW_POWER_RATIO) {
    return { label: '전력', value: `${pct}%`, color: palette.amber, ratio, a11y: `전력 부족 ${pct}퍼센트` };
  }
  return { label: '전력', value: `${pct}%`, color: palette.green, ratio, a11y: `전력 정상 ${pct}퍼센트` };
}

// ── 오늘 걸음 ───────────────────────────────────────
export type StepsStatus =
  | { kind: 'counted'; steps: number }
  | { kind: 'settled'; steps: number }
  | { kind: 'syncing'; steps?: number }
  | { kind: 'noPermission' }
  | { kind: 'failed' };

/** 막대 기준 걸음 수. ⚠ 미확정 — 임시로 일일 인정 상한 15,000보 */
export const STEPS_GAUGE_FULL = 15000;

const fmt = (n: number) => n.toLocaleString('ko-KR');

export function stepsGauge(s: StepsStatus): GaugeView {
  const label = '오늘 걸음';
  switch (s.kind) {
    case 'counted':
      return { label, value: fmt(s.steps), color: palette.amber, ratio: s.steps / STEPS_GAUGE_FULL, a11y: `오늘 걸음 ${fmt(s.steps)}보` };
    case 'settled':
      return { label, value: '반영 완료', color: palette.green, ratio: s.steps / STEPS_GAUGE_FULL, a11y: `오늘 걸음 ${fmt(s.steps)}보, 전력에 반영 완료` };
    case 'syncing':
      return { label, value: '연결 중', color: palette.weatherClear, ratio: (s.steps ?? 0) / STEPS_GAUGE_FULL, a11y: '걸음 기록을 가져오는 중' };
    case 'noPermission':
      return { label, value: '권한 필요', color: palette.gray, ratio: 0, a11y: '걸음 접근 권한이 필요합니다' };
    case 'failed':
      return { label, value: '재시도', color: palette.red, ratio: 3 / 13, a11y: '걸음 조회 실패, 다시 시도해 주세요' };
  }
}

// ── 날씨 ────────────────────────────────────────────
export type WeatherCondition = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW_COLD' | 'HEAT';

export type WeatherStatus =
  | { kind: 'ok'; condition: WeatherCondition }
  | { kind: 'alert' } // 기상 특보 → 대피 모드. 다른 날씨보다 우선
  | { kind: 'unknown' };

const WEATHER: Record<WeatherCondition, { text: string; color: string }> = {
  CLEAR: { text: '맑음', color: palette.weatherClear },
  CLOUDY: { text: '흐림', color: palette.weatherCloudy },
  RAIN: { text: '비', color: palette.weatherRain },
  SNOW_COLD: { text: '눈·한파', color: palette.weatherSnow },
  HEAT: { text: '폭염', color: palette.weatherHeat },
};

/** 날씨 막대는 강도·위험도를 뜻하지 않음 (디자인 주석) → 고정 채움 */
const WEATHER_FILL = 11 / 13;

export function weatherGauge(s: WeatherStatus): GaugeView {
  const label = '날씨';
  if (s.kind === 'alert') {
    return { label, value: '경보', color: palette.red, ratio: WEATHER_FILL, a11y: '기상 특보, 대피 모드' };
  }
  if (s.kind === 'unknown') {
    return { label, value: '확인 중', color: palette.gray, ratio: 3 / 13, a11y: '날씨 정보 없음' };
  }
  const w = WEATHER[s.condition];
  return { label, value: w.text, color: w.color, ratio: WEATHER_FILL, a11y: `날씨 ${w.text}` };
}
