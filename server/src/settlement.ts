/**
 * 정산 엔진 (설계 보고서 3.3.3)
 *
 * DB와 무관한 순수 함수로 만들어서, 서버 없이도 단위 테스트로 규칙을 검증할 수 있다.
 * 순서: ① 경과 시간만큼 소모 → ② 방전 지속 시간에 따라 동물 동면·이탈
 *       → ③ 걸음 검증 후 충전(정산 시점 일괄 반영) → ④ 상태 단계 갱신
 */
import {
  ABANDON_AFTER_HOURS,
  AnimalState,
  ArkStatus,
  BASE_CONSUME_PER_HOUR,
  CLOCK_SKEW_TOLERANCE_MS,
  DAILY_STEP_ENERGY_CAP,
  DORMANT_EVERY_HOURS,
  LOW_POWER_RATIO,
  MAX_STEPS_PER_HOUR,
  POWER_SAVING_RATE,
  UNITS_PER_STEP,
  WEATHER_TABLE,
  WeatherType,
  toWh,
} from './rules.js';

const HOUR = 60 * 60 * 1000;

export interface ArkState {
  energy: number; // 0.01Wh 단위
  maxEnergy: number;
  status: ArkStatus;
  powerSaving: boolean;
  blackoutSince: Date | null;
}

export interface AnimalRef {
  id: number;
  name: string;
  state: AnimalState;
  /**
   * 마지막 상태 변경 시각. LEFT 동물은 반드시 넣는다.
   * 이번 방전 중에 떠난 동물을 "이미 동면한 마리 수"에 세기 위해 쓴다.
   */
  stateChangedAt?: Date;
}

export interface StepInput {
  raw: number;
  from: Date;
  to: Date;
}

export interface SettleInput {
  now: Date;
  lastSettledAt: Date;
  lastStepSyncAt: Date;
  ark: ArkState;
  weather: WeatherType;
  steps: StepInput | null;
  /** 오늘(KST) 이미 걸음으로 충전한 양 (일일 상한 계산용) */
  chargedTodayUnits: number;
  /** 보유 동물 (LEFT 포함). 앞쪽부터 먼저 동면에 들어간다. */
  animals: AnimalRef[];
}

export interface AnimalChange {
  id: number;
  name: string;
  from: AnimalState;
  to: AnimalState;
}

export interface SettleSummary {
  elapsedHours: number;
  weather: WeatherType;
  consumedWh: number;
  rawSteps: number;
  acceptedSteps: number;
  chargedWh: number;
  /** 상한 등으로 충전되지 못한 전력 */
  wastedWh: number;
  rejectReasons: string[];
  statusBefore: ArkStatus;
  statusAfter: ArkStatus;
  blackoutHours: number;
  animalChanges: AnimalChange[];
}

export interface SettleOutput {
  ark: ArkState;
  /**
   * 소모 계산에 반영한 마지막 시각 (다음 정산의 lastSettledAt).
   * 1unit(0.01Wh)이 안 되는 자투리 시간은 버리지 않고 다음 정산으로 넘긴다.
   * 이렇게 하지 않으면 자주 정산할수록 반올림으로 소모가 사라진다.
   */
  settledUntil: Date;
  /** 이번 정산에서 인정된 걸음 구간의 끝 (다음 조회 시작점) */
  lastStepSyncAt: Date;
  acceptedSteps: number;
  chargedUnits: number;
  consumedUnits: number;
  summary: SettleSummary;
}

export function statusOf(energy: number, maxEnergy: number): ArkStatus {
  if (energy <= 0) return 'BLACKOUT';
  if (energy <= maxEnergy * LOW_POWER_RATIO) return 'LOW_POWER';
  return 'NORMAL';
}

export function settle(input: SettleInput): SettleOutput {
  const { now, ark: before, weather } = input;
  const ark: ArkState = { ...before };
  const rejectReasons: string[] = [];
  const weatherRule = WEATHER_TABLE[weather];

  // ① 소모 ---------------------------------------------------------------
  const elapsedMs = Math.max(0, now.getTime() - input.lastSettledAt.getTime());
  const ratePerHour =
    BASE_CONSUME_PER_HOUR * weatherRule.consumeRate * (ark.powerSaving ? POWER_SAVING_RATE : 1);
  // 소모는 정수 unit으로 내림하고, 그만큼의 시간만 정산한 것으로 본다 (나머지는 이월)
  const wantConsume = Math.floor((elapsedMs / HOUR) * ratePerHour);
  const consumedUnits = Math.min(ark.energy, wantConsume);
  let settledUntil = now;

  if (ark.energy > 0 && wantConsume >= ark.energy) {
    // 이번 구간 도중에 방전됨 → 방전 시작 시각을 계산해서 기록. 방전 이후는 소모가 없으니 now까지 정산 완료
    const hoursToZero = ark.energy / ratePerHour;
    ark.blackoutSince = new Date(input.lastSettledAt.getTime() + hoursToZero * HOUR);
  } else if (ark.energy > 0) {
    // consumedUnits 만큼에 해당하는 시간만 진행 (ceil이어도 elapsedMs를 넘지 않음)
    const usedMs = Math.ceil((consumedUnits / ratePerHour) * HOUR);
    settledUntil = new Date(input.lastSettledAt.getTime() + Math.min(usedMs, elapsedMs));
  }
  ark.energy -= consumedUnits;
  if (ark.energy <= 0) {
    ark.energy = 0;
    if (!ark.blackoutSince) ark.blackoutSince = input.lastSettledAt;
  }

  // ② 방전 지속 시간에 따른 동면·이탈 (충전 전에 판단: 그동안 꺼져 있었던 것은 사실이므로)
  const animalChanges: AnimalChange[] = [];
  let blackoutHours = 0;
  if (ark.energy === 0 && ark.blackoutSince) {
    blackoutHours = Math.max(0, (now.getTime() - ark.blackoutSince.getTime()) / HOUR);
    const states = new Map(input.animals.map((a) => [a.id, a.state]));

    const targetDormant = Math.floor(blackoutHours / DORMANT_EVERY_HOURS);
    // 이번 방전 중에 동면했다가 이미 떠난 동물도 센다.
    // 세지 않으면 72시간 이후 접속할 때마다 남은 동물이 새로 동면→이탈해서, 자주 접속할수록 더 많이 떠난다.
    const since = ark.blackoutSince.getTime();
    let dormantNow = input.animals.filter(
      (a) => a.state === 'DORMANT' || (a.state === 'LEFT' && (a.stateChangedAt?.getTime() ?? -Infinity) >= since),
    ).length;
    for (const a of input.animals) {
      if (dormantNow >= targetDormant) break;
      if (states.get(a.id) === 'ACTIVE') {
        states.set(a.id, 'DORMANT');
        animalChanges.push({ id: a.id, name: a.name, from: 'ACTIVE', to: 'DORMANT' });
        dormantNow++;
      }
    }

    if (blackoutHours >= ABANDON_AFTER_HOURS) {
      for (const a of input.animals) {
        if (states.get(a.id) === 'DORMANT') {
          const prev = animalChanges.find((c) => c.id === a.id);
          if (prev) prev.to = 'LEFT';
          else animalChanges.push({ id: a.id, name: a.name, from: 'DORMANT', to: 'LEFT' });
          states.set(a.id, 'LEFT');
        }
      }
    }
  }

  // ③ 걸음 검증 및 충전 ---------------------------------------------------
  let acceptedSteps = 0;
  let chargedUnits = 0;
  let wastedUnits = 0;
  let lastStepSyncAt = input.lastStepSyncAt;

  if (input.steps) {
    const { raw, from, to } = input.steps;
    if (!Number.isFinite(raw) || raw < 0 || to.getTime() < from.getTime()) {
      rejectReasons.push('INVALID_INPUT');
    } else if (from.getTime() < input.lastStepSyncAt.getTime()) {
      // 이미 정산한 구간과 겹침 → 중복 반영 방지 (REQ-F-02)
      // 여유를 두면 짧은 구간을 새 requestId로 다시 보낼 때 중복 충전된다. 시계 오차 허용은 아래 to 검사에만 둔다.
      rejectReasons.push('OVERLAP');
    } else if (to.getTime() > now.getTime() + CLOCK_SKEW_TOLERANCE_MS) {
      rejectReasons.push('FUTURE_TIME');
    } else {
      const hours = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / HOUR));
      const hourlyCap = MAX_STEPS_PER_HOUR * hours;
      acceptedSteps = Math.floor(raw);
      if (acceptedSteps > hourlyCap) {
        acceptedSteps = hourlyCap;
        rejectReasons.push('HOURLY_CAP');
      }

      let gain = Math.floor(acceptedSteps * UNITS_PER_STEP * weatherRule.stepBonusRate);

      const dailyRemain = Math.max(0, DAILY_STEP_ENERGY_CAP - input.chargedTodayUnits);
      if (gain > dailyRemain) {
        wastedUnits += gain - dailyRemain;
        gain = dailyRemain;
        rejectReasons.push('DAILY_CAP');
      }

      const room = ark.maxEnergy - ark.energy;
      if (gain > room) {
        wastedUnits += gain - room;
        gain = room;
        rejectReasons.push('BATTERY_FULL');
      }

      chargedUnits = gain;
      ark.energy += gain;
      lastStepSyncAt = to;
    }
  }

  // ④ 상태 갱신 -----------------------------------------------------------
  ark.status = statusOf(ark.energy, ark.maxEnergy);
  if (ark.status !== 'BLACKOUT') ark.blackoutSince = null;

  return {
    ark,
    settledUntil,
    lastStepSyncAt,
    acceptedSteps,
    chargedUnits,
    consumedUnits,
    summary: {
      elapsedHours: Math.round((elapsedMs / HOUR) * 10) / 10,
      weather,
      consumedWh: toWh(consumedUnits),
      rawSteps: input.steps ? Math.max(0, Math.floor(input.steps.raw) || 0) : 0,
      acceptedSteps,
      chargedWh: toWh(chargedUnits),
      wastedWh: toWh(wastedUnits),
      rejectReasons,
      statusBefore: before.status,
      statusAfter: ark.status,
      blackoutHours: Math.round(blackoutHours * 10) / 10,
      animalChanges,
    },
  };
}
