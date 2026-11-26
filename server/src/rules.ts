/**
 * 게임 규칙 상수 (설계 보고서 2.4절)
 * 전력은 모두 0.01Wh 단위 정수로 다룬다. → 1Wh = 100 units
 * 100보 = 1Wh 이므로 "1보 = 1 unit" 이 된다.
 */

export const UNITS_PER_WH = 100;

/** 걸음 → 전력: 1보당 unit (100보 = 1Wh) */
export const UNITS_PER_STEP = 1;

/** 방주 배터리 최대 용량: 200Wh */
export const DEFAULT_MAX_ENERGY = 200 * UNITS_PER_WH;

/** 기본 유지비: 1Wh/시간 (하루 24Wh) */
export const BASE_CONSUME_PER_HOUR = 1 * UNITS_PER_WH;

/** 절전 모드 배율: 유지비 절반 */
export const POWER_SAVING_RATE = 0.5;

/** 일일 걸음 전력 획득 상한: 150Wh (15,000보) */
export const DAILY_STEP_ENERGY_CAP = 150 * UNITS_PER_WH;

/** 시간당 인정 걸음 상한 */
export const MAX_STEPS_PER_HOUR = 12_000;

/** 걸음 구간 끝(to)이 서버 시각보다 이만큼까지 앞서는 것은 폰 시계 오차로 보고 허용 */
export const CLOCK_SKEW_TOLERANCE_MS = 60_000;

/** 상태 기준: 잔여 30% 이하 → LOW_POWER */
export const LOW_POWER_RATIO = 0.3;

/** BLACKOUT 이 24시간 지속될 때마다 동물 1마리 동면 */
export const DORMANT_EVERY_HOURS = 24;

/** BLACKOUT 72시간 지속 → 동면 동물이 방주를 떠남 */
export const ABANDON_AFTER_HOURS = 72;

/** 동면 동물 깨우기 비용: 10Wh */
export const WAKE_COST = 10 * UNITS_PER_WH;

/** 한국 시간 오프셋 (일일 상한의 '하루' 기준) */
export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export type ArkStatus = 'NORMAL' | 'LOW_POWER' | 'BLACKOUT';
export type AnimalState = 'ACTIVE' | 'DORMANT' | 'LEFT';
export type WeatherType = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW' | 'HEAT' | 'ALERT';

/** 날씨 배율 테이블 (설계 보고서 2.4.2) */
export const WEATHER_TABLE: Record<WeatherType, { label: string; consumeRate: number; stepBonusRate: number }> = {
  CLEAR: { label: '맑음', consumeRate: 1.0, stepBonusRate: 1.0 },
  CLOUDY: { label: '흐림', consumeRate: 1.1, stepBonusRate: 1.0 },
  RAIN: { label: '비', consumeRate: 1.3, stepBonusRate: 1.2 },
  SNOW: { label: '눈·한파', consumeRate: 1.5, stepBonusRate: 1.3 },
  HEAT: { label: '폭염', consumeRate: 1.3, stepBonusRate: 1.3 },
  // 기상 경보: 야외 활동을 유도하지 않도록 소모는 기본값, 보너스만 크게 (대피 모드)
  ALERT: { label: '기상 경보(대피 모드)', consumeRate: 1.0, stepBonusRate: 1.5 },
};

export const WEATHER_TYPES = Object.keys(WEATHER_TABLE) as WeatherType[];

export function isWeatherType(v: unknown): v is WeatherType {
  return typeof v === 'string' && (WEATHER_TYPES as string[]).includes(v);
}

/** 한국 시간 기준 '오늘 0시'의 실제 시각 */
export function startOfTodayKst(now: Date): Date {
  const day = 24 * 60 * 60 * 1000;
  const kst = now.getTime() + KST_OFFSET_MS;
  return new Date(Math.floor(kst / day) * day - KST_OFFSET_MS);
}

export const toWh = (units: number) => Math.round(units) / UNITS_PER_WH;
