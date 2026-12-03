/**
 * 앱 안의 목업 서버 — 실제 서버와 같은 ArkApi 모양.
 * EXPO_PUBLIC_DATA_SOURCE=mock 일 때 쓴다. 앱을 다시 켜면 처음 상태(Figma 예시 값)로 돌아간다.
 */
import { DEX_TOTAL } from '@/data/species';

import { ApiError } from '../client';
import type { ArkApi, ArkView, CrankResponse, ManualCharge, Rules, SyncBody, SyncResponse } from '../types';
import { kstDay, RULES, WEATHER, simulate, statusOf, type SimState } from './simulate';

const HOUR = 3_600_000;
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/** sprite = 앱 species 코드 → Figma 그림과 연결된다 */
const DICT: Record<number, { name: string; description: string; rarity: string; sprite: string }> = {
  1: { name: '홀랜드 롭', description: '작은 체구와 아래로 처진 귀가 특징인 집토끼 품종입니다.', rarity: 'COMMON', sprite: 'holland-lop' },
  2: { name: '사막여우', description: '몸에 비해 아주 큰 귀로 열을 식히는 작은 여우입니다.', rarity: 'RARE', sprite: 'fennec-fox' },
  3: { name: '레오파드게코', description: '표범 같은 점무늬를 가진 야행성 도마뱀붙이입니다.', rarity: 'COMMON', sprite: 'leopard-gecko' },
};

const start = Date.now();
let sim: SimState = {
  energyWh: 136, // Figma 01·02 예시
  reserveWh: 0,
  powerSaving: false,
  blackoutSince: null,
  weather: 'CLEAR',
  lastSettledAt: start - 18 * HOUR, // 첫 접속에 정산 요약이 보이도록
  animals: [1, 2, 3].map((id) => ({ id, name: DICT[id].name, state: 'ACTIVE' as const })),
  stepsByDay: {},
};
let lastStepSyncAt = start - 18 * HOUR;
let totalSteps = 0;
/** 1시간 단위 전송 시 같은 시간의 이전 값 (증가분만 인정) */
const reportedByHour = new Map<number, number>();
const done = new Map<string, SyncResponse>();
/** KST 날짜 → 그날 수동 발전 횟수 */
const crankByDay: Record<string, number> = {};
const crankDone = new Map<string, CrankResponse>();

function manualCharge(): ManualCharge {
  return {
    usedToday: crankByDay[kstDay(Date.now())] ?? 0,
    dailyLimit: RULES.crankDailyLimit,
    whPerCrank: RULES.crankWh,
  };
}

function view(): ArkView {
  const w = WEATHER[sim.weather];
  const energy = sim.energyWh;
  return {
    user: {
      id: 1,
      nickname: '탐색자',
      totalSteps,
      lastSettledAt: new Date(sim.lastSettledAt).toISOString(),
      lastStepSyncAt: new Date(lastStepSyncAt).toISOString(),
    },
    weather: { type: sim.weather, label: w.label, consumeRate: w.consumeRate, stepBonusRate: w.stepBonusRate },
    ark: {
      energyWh: Math.round(energy * 100) / 100,
      maxWh: RULES.maxWh,
      percent: Math.round((energy / RULES.maxWh) * 1000) / 10,
      status: statusOf(energy + sim.reserveWh, RULES.maxWh),
      powerSaving: sim.powerSaving,
      blackoutSince: sim.blackoutSince ? new Date(sim.blackoutSince).toISOString() : null,
      manualCharge: manualCharge(),
    },
    animals: sim.animals.map((a) => ({
      id: a.id,
      animalId: a.id,
      name: DICT[a.id].name,
      description: DICT[a.id].description,
      rarity: DICT[a.id].rarity,
      sprite: DICT[a.id].sprite,
      state: a.state,
      affinity: 0,
    })),
    codex: { discovered: sim.animals.length, total: DEX_TOTAL },
  };
}

function settleNow(stepsAt = new Map<number, number>()) {
  const r = simulate(sim, Date.now(), stepsAt);
  sim = r.next;
  totalSteps += r.summary.acceptedSteps;
  return r.summary;
}

function stepsFromBody(body: SyncBody): Map<number, number> {
  const out = new Map<number, number>();
  if ('hours' in body) {
    for (const h of body.hours) {
      const at = Date.parse(h.hourStart);
      const inc = Math.max(0, h.steps - (reportedByHour.get(at) ?? 0));
      reportedByHour.set(at, Math.max(h.steps, reportedByHour.get(at) ?? 0));
      if (inc > 0) out.set(at, inc);
    }
    if (body.hours.length) lastStepSyncAt = Date.now();
    return out;
  }
  if (body.steps === undefined || !body.from || !body.to) return out;
  // 합계 전송: 구간 안의 정시들에 고르게 나눈다
  const from = Date.parse(body.from);
  const to = Date.parse(body.to);
  const hours: number[] = [];
  for (let h = Math.floor(from / HOUR) * HOUR; h < Math.max(to, from + 1); h += HOUR) hours.push(h);
  const each = Math.floor(body.steps / hours.length);
  hours.forEach((h, i) => out.set(h, each + (i === hours.length - 1 ? body.steps! - each * hours.length : 0)));
  lastStepSyncAt = to;
  return out;
}

/** 개발·시연용 상태 시나리오 (목업 모드 전용, dev/health 화면) */
export type MockScenario = 'NORMAL' | 'LOW' | 'BLACKOUT' | 'DORMANT' | 'ABANDON';

/** 방전이 몇 시간 전에 시작된 것으로 둘지 (24시간~ 동면, 72시간~ 이탈) */
const SCENARIO: Record<MockScenario, { energyWh: number; blackoutHoursAgo?: number }> = {
  NORMAL: { energyWh: 136 },
  LOW: { energyWh: 40 },
  BLACKOUT: { energyWh: 0, blackoutHoursAgo: 10 },
  DORMANT: { energyWh: 0, blackoutHoursAgo: 30 },
  ABANDON: { energyWh: 0, blackoutHoursAgo: 80 },
};

/**
 * 시나리오 상태로 바꾼다. 방전 시나리오는 방전 시작 시각부터 아직 정산하지 않은 것으로 두어,
 * 다음 정산에서 규칙(6시간마다 1마리 동면, 72시간 이탈)대로 동물 상태가 바뀌는 것까지 보이게 한다.
 * 걸음은 지금부터 다시 센다(이전 걸음이 섞여 충전되지 않도록).
 */
export function setMockScenario(kind: MockScenario) {
  const now = Date.now();
  const s = SCENARIO[kind];
  const since = s.blackoutHoursAgo !== undefined ? now - s.blackoutHoursAgo * HOUR : null;
  sim = {
    ...sim,
    energyWh: s.energyWh,
    reserveWh: 0,
    powerSaving: false,
    blackoutSince: since,
    lastSettledAt: since ?? now,
    animals: sim.animals.map((a) => ({ ...a, state: 'ACTIVE' as const })),
    stepsByDay: {},
  };
  lastStepSyncAt = now;
  reportedByHour.clear();
  delete crankByDay[kstDay(now)];
}

/** 기상 특보(대피 모드) 켜기·끄기 */
export function setMockWeatherAlert(on: boolean) {
  sim = { ...sim, weather: on ? 'ALERT' : 'CLEAR' };
}

export function isMockWeatherAlert() {
  return sim.weather === 'ALERT';
}

export const mockApi: ArkApi = {
  async getArk() {
    await delay();
    return view();
  },
  async sync(body) {
    await delay(400);
    const prev = done.get(body.requestId);
    if (prev) return { ...prev, duplicated: true };
    const summary = settleNow(stepsFromBody(body));
    const res: SyncResponse = { duplicated: false, summary, state: view() };
    done.set(body.requestId, res);
    return res;
  },
  async setPowerSaving(on) {
    await delay();
    settleNow(); // 바꾸기 전까지는 이전 설정으로 정산
    sim = { ...sim, powerSaving: on };
    return view();
  },
  async wake(userAnimalId) {
    await delay();
    settleNow();
    const a = sim.animals.find((x) => x.id === userAnimalId);
    if (!a) throw new ApiError('ANIMAL_NOT_FOUND', '동물을 찾을 수 없습니다.', 404);
    if (a.state !== 'DORMANT') throw new ApiError('NOT_DORMANT', '동면 중인 동물만 깨울 수 있습니다.', 409);
    if (sim.energyWh < RULES.wakeAllAtWh) throw new ApiError('NOT_ENOUGH_ENERGY', '전력이 10Wh 이상 필요합니다.', 409);
    sim = {
      ...sim,
      energyWh: sim.energyWh - RULES.wakeAllAtWh,
      animals: sim.animals.map((x) => (x.id === userAnimalId ? { ...x, state: 'ACTIVE' } : x)),
    };
    return view();
  },
  async crank(requestId) {
    await delay(200);
    const prev = crankDone.get(requestId);
    if (prev) return { ...prev, duplicated: true };
    settleNow(); // 지금까지의 소모를 먼저 반영
    const day = kstDay(Date.now());
    if ((crankByDay[day] ?? 0) >= RULES.crankDailyLimit) {
      throw new ApiError('DAILY_LIMIT', `수동 발전은 하루 ${RULES.crankDailyLimit}회까지입니다.`, 409);
    }
    crankByDay[day] = (crankByDay[day] ?? 0) + 1;
    // 본 저장소 → 보관 전력 순서 (N1)
    const toMain = Math.min(RULES.crankWh, RULES.maxWh - sim.energyWh);
    const toReserve = Math.min(RULES.crankWh - toMain, RULES.reserveMaxWh - sim.reserveWh);
    const energyWh = sim.energyWh + toMain;
    sim = {
      ...sim,
      energyWh,
      reserveWh: sim.reserveWh + toReserve,
      blackoutSince: energyWh > 0 ? null : sim.blackoutSince,
      // Q10: 방주에 10Wh가 차면 잠든 동물이 모두 깨어남
      animals:
        energyWh >= RULES.wakeAllAtWh
          ? sim.animals.map((a) => (a.state === 'DORMANT' ? { ...a, state: 'ACTIVE' as const } : a))
          : sim.animals,
    };
    const res: CrankResponse = {
      duplicated: false,
      chargedWh: toMain + toReserve,
      manualCharge: manualCharge(),
      state: view(),
    };
    crankDone.set(requestId, res);
    return res;
  },
  async getRules(): Promise<Rules> {
    await delay(50);
    return {
      stepsPerWh: RULES.stepsPerWh,
      maxWh: RULES.maxWh,
      consumeWhPerHour: RULES.consumeWhPerHour,
      dailyStepCapWh: RULES.dailyStepCap / RULES.stepsPerWh,
      maxStepsPerHour: RULES.maxStepsPerHour,
      lowPowerRatio: RULES.lowPowerRatio,
      dormantEveryHours: RULES.dormantEveryHours,
      abandonAfterHours: RULES.abandonAfterHours,
      wakeCostWh: RULES.wakeAllAtWh,
      weather: WEATHER,
    };
  },
};
