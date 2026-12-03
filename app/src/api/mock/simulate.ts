/**
 * 목업 정산기 — 팀 확정 규칙(docs/개발계획.md 8장)대로 **시간 순서**로 정산한다.
 * 서버가 docs/서버_수정요청.md 대로 바뀌었을 때의 동작을 미리 보는 용도이며, 실제 규칙의 기준은 서버다.
 */
import type { ServerAnimalState, ServerArkStatus, ServerWeather, SettleSummary } from '../types';

const HOUR = 3_600_000;
const KST = 9 * HOUR;

export const RULES = {
  stepsPerWh: 100,
  maxWh: 200,
  reserveMaxWh: 100, // Q1
  consumeWhPerHour: 1,
  powerSaveWhPerHour: 0.5, // Q7: 날씨 무관
  dailyStepCap: 15_000, // Q5: 걸음에 먼저 적용
  maxStepsPerHour: 12_000, // Q6
  lowPowerRatio: 0.3,
  dormantStartHours: 24, // Q10
  dormantEveryHours: 6,
  wakeAllAtWh: 10,
  abandonAfterHours: 72,
  crankWh: 2, // Q11
  crankDailyLimit: 10,
} as const;

export const WEATHER: Record<ServerWeather, { label: string; consumeRate: number; stepBonusRate: number }> = {
  CLEAR: { label: '맑음', consumeRate: 1.0, stepBonusRate: 1.0 },
  CLOUDY: { label: '흐림', consumeRate: 1.1, stepBonusRate: 1.0 },
  RAIN: { label: '비', consumeRate: 1.3, stepBonusRate: 1.2 },
  SNOW: { label: '눈·한파', consumeRate: 1.5, stepBonusRate: 1.3 },
  HEAT: { label: '폭염', consumeRate: 1.3, stepBonusRate: 1.3 },
  ALERT: { label: '기상 경보(대피 모드)', consumeRate: 1.0, stepBonusRate: 1.5 },
};

export type SimAnimal = { id: number; name: string; state: ServerAnimalState };

export type SimState = {
  energyWh: number;
  reserveWh: number;
  powerSaving: boolean;
  blackoutSince: number | null;
  weather: ServerWeather;
  lastSettledAt: number;
  animals: SimAnimal[];
  /** KST 날짜(YYYY-MM-DD) → 그날 인정된 걸음 */
  stepsByDay: Record<string, number>;
};

export const statusOf = (wh: number, max: number): ServerArkStatus =>
  wh <= 0 ? 'BLACKOUT' : wh <= max * RULES.lowPowerRatio ? 'LOW_POWER' : 'NORMAL';

export const kstDay = (t: number) => new Date(t + KST).toISOString().slice(0, 10);

/** 시간 순서 정산. stepsAt: 정시(ms) → 그 시간에 새로 인정할 걸음(증가분) */
export function simulate(s: SimState, now: number, stepsAt: Map<number, number>): { next: SimState; summary: SettleSummary } {
  const next: SimState = { ...s, animals: s.animals.map((a) => ({ ...a })), stepsByDay: { ...s.stepsByDay } };
  const w = WEATHER[s.weather];
  const statusBefore = statusOf(s.energyWh + s.reserveWh, RULES.maxWh);
  const changes = new Map<number, { id: number; name: string; from: ServerAnimalState; to: ServerAnimalState }>();
  let consumed = 0;
  let charged = 0;
  let wasted = 0;
  let raw = 0;
  let accepted = 0;
  let maxBlackoutHours = 0;
  const reasons = new Set<string>();

  const setState = (a: SimAnimal, to: ServerAnimalState) => {
    if (a.state === to) return;
    const prev = changes.get(a.id);
    changes.set(a.id, { id: a.id, name: a.name, from: prev?.from ?? a.state, to });
    a.state = to;
  };

  // 이미 정산 시각보다 이른 걸음은 첫 구간에 넣는다
  const pending = [...stepsAt.entries()].sort((a, b) => a[0] - b[0]);

  let t = s.lastSettledAt;
  while (t < now) {
    const t1 = Math.min(now, Math.floor(t / HOUR) * HOUR + HOUR);

    // ① 이 구간에 걸은 걸음 충전 (먼저 충전해야 걸은 시간에 정전으로 잡히지 않는다)
    while (pending.length && pending[0][0] < t1) {
      const [hourStart, stepsRaw] = pending.shift()!;
      raw += stepsRaw;
      let steps = Math.min(stepsRaw, RULES.maxStepsPerHour);
      if (steps < stepsRaw) reasons.add('HOURLY_CAP');
      const day = kstDay(hourStart);
      const room = Math.max(0, RULES.dailyStepCap - (next.stepsByDay[day] ?? 0));
      if (steps > room) {
        reasons.add('DAILY_CAP');
        wasted += ((steps - room) / RULES.stepsPerWh) * w.stepBonusRate;
        steps = room;
      }
      next.stepsByDay[day] = (next.stepsByDay[day] ?? 0) + steps;
      accepted += steps;
      let gain = (steps / RULES.stepsPerWh) * w.stepBonusRate;
      const toMain = Math.min(gain, RULES.maxWh - next.energyWh);
      next.energyWh += toMain;
      gain -= toMain;
      const toReserve = Math.min(gain, RULES.reserveMaxWh - next.reserveWh);
      next.reserveWh += toReserve;
      if (gain - toReserve > 0) {
        reasons.add('BATTERY_FULL');
        wasted += gain - toReserve;
      }
      charged += toMain + toReserve;
    }

    // ② 소모 (본 저장소 → 보관 전력 순서, N1)
    const rate = next.powerSaving ? RULES.powerSaveWhPerHour : RULES.consumeWhPerHour * w.consumeRate;
    let need = (rate * (t1 - t)) / HOUR;
    const fromMain = Math.min(need, next.energyWh);
    next.energyWh -= fromMain;
    need -= fromMain;
    const fromReserve = Math.min(need, next.reserveWh);
    next.reserveWh -= fromReserve;
    need -= fromReserve;
    consumed += fromMain + fromReserve;

    // ③ 방전·회복
    if (next.energyWh <= 0 && next.reserveWh <= 0) {
      next.energyWh = 0;
      if (next.blackoutSince === null) next.blackoutSince = t + ((rate * (t1 - t)) / HOUR - need) / rate * HOUR;
      const hours = (t1 - next.blackoutSince) / HOUR;
      maxBlackoutHours = Math.max(maxBlackoutHours, hours);
      const target =
        hours < RULES.dormantStartHours ? 0 : 1 + Math.floor((hours - RULES.dormantStartHours) / RULES.dormantEveryHours);
      let dormant = next.animals.filter((a) => a.state === 'DORMANT').length;
      for (const a of next.animals) {
        if (dormant >= target) break;
        if (a.state === 'ACTIVE') {
          setState(a, 'DORMANT');
          dormant++;
        }
      }
      if (hours >= RULES.abandonAfterHours) next.animals.forEach((a) => a.state === 'DORMANT' && setState(a, 'LEFT'));
    } else {
      next.blackoutSince = null;
      if (next.energyWh >= RULES.wakeAllAtWh) next.animals.forEach((a) => a.state === 'DORMANT' && setState(a, 'ACTIVE'));
    }
    t = t1;
  }
  next.lastSettledAt = now;

  const r1 = (n: number) => Math.round(n * 100) / 100;
  return {
    next,
    summary: {
      elapsedHours: Math.round(((now - s.lastSettledAt) / HOUR) * 10) / 10,
      weather: s.weather,
      consumedWh: r1(consumed),
      rawSteps: raw,
      acceptedSteps: accepted,
      chargedWh: r1(charged),
      wastedWh: r1(wasted),
      rejectReasons: [...reasons],
      statusBefore,
      statusAfter: statusOf(next.energyWh + next.reserveWh, RULES.maxWh),
      blackoutHours: Math.round(maxBlackoutHours * 10) / 10,
      animalChanges: [...changes.values()],
    },
  };
}
