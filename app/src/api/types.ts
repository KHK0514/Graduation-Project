/**
 * 서버(server/) API 타입 — server/src/arkService.ts · routes.ts 응답 형태를 그대로 옮김.
 * 서버가 바뀌면 이 파일만 맞추면 된다.
 */

export type ServerArkStatus = 'NORMAL' | 'LOW_POWER' | 'BLACKOUT';
export type ServerAnimalState = 'ACTIVE' | 'DORMANT' | 'LEFT';
export type ServerWeather = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW' | 'HEAT' | 'ALERT';

/** GET /api/ark (그리고 다른 API의 state) */
export interface ArkView {
  user: { id: number; nickname: string; totalSteps: number; lastSettledAt: string; lastStepSyncAt: string };
  weather: { type: ServerWeather; label: string; consumeRate: number; stepBonusRate: number };
  ark: {
    energyWh: number;
    maxWh: number;
    percent: number;
    status: ServerArkStatus;
    powerSaving: boolean;
    blackoutSince: string | null;
    /** 수동 발전 현황 — 서버 수정 요청 9번 (아직 서버에 없어 선택값) */
    manualCharge?: ManualCharge;
  };
  animals: {
    id: number; // user_animal_id
    animalId: number;
    name: string;
    description: string;
    rarity: string;
    sprite: string | null;
    state: ServerAnimalState;
    affinity: number;
  }[];
  codex: { discovered: number; total: number };
}

/** 수동 발전(크랭크) 현황 (팀 확정 Q11: 1회 2Wh, 하루 10회, KST 00시 기준) */
export interface ManualCharge {
  usedToday: number;
  dailyLimit: number;
  whPerCrank: number;
}

/** POST /api/ark/crank 응답 (서버 수정 요청 9번) */
export interface CrankResponse {
  duplicated: boolean;
  chargedWh: number;
  manualCharge: ManualCharge;
  state: ArkView;
}

/** 정산 요약 (server/src/settlement.ts SettleSummary) */
export interface SettleSummary {
  elapsedHours: number;
  weather: ServerWeather;
  consumedWh: number;
  rawSteps: number;
  acceptedSteps: number;
  chargedWh: number;
  wastedWh: number;
  /** INVALID_INPUT · OVERLAP · FUTURE_TIME · HOURLY_CAP · DAILY_CAP · BATTERY_FULL */
  rejectReasons: string[];
  statusBefore: ServerArkStatus;
  statusAfter: ServerArkStatus;
  blackoutHours: number;
  animalChanges: { id: number; name: string; from: ServerAnimalState; to: ServerAnimalState }[];
}

/** POST /api/sync 응답 */
export interface SyncResponse {
  duplicated: boolean;
  summary: SettleSummary;
  state: ArkView;
}

/** GET /api/rules */
export interface Rules {
  stepsPerWh: number;
  maxWh: number;
  consumeWhPerHour: number;
  dailyStepCapWh: number;
  maxStepsPerHour: number;
  lowPowerRatio: number;
  dormantEveryHours: number;
  abandonAfterHours: number;
  wakeCostWh: number;
  weather: Record<ServerWeather, { label: string; consumeRate: number; stepBonusRate: number }>;
}

/** 정시 기준 1시간 걸음 (Health Connect aggregateGroupByDuration 결과) */
export interface HourlyStep {
  /** 정시 ISO 시각 */
  hourStart: string;
  steps: number;
  dataOrigins: string[];
}

/** 현재 서버 형식: 합계 1개 (steps 생략 시 시간 경과분 소모만 정산) */
export interface SyncBodySum {
  requestId: string;
  steps?: number;
  from?: string;
  to?: string;
}

/** 서버 수정 후 형식: 1시간 단위 + 지역 코드 (docs/서버_수정요청.md 1·7번) */
export interface SyncBodyHourly {
  requestId: string;
  regionCode: string | null;
  hours: HourlyStep[];
}

export type SyncBody = SyncBodySum | SyncBodyHourly;

/** 앱이 쓰는 API 묶음 — 실제 서버와 목업이 같은 모양을 구현한다 */
export interface ArkApi {
  getArk(): Promise<ArkView>;
  sync(body: SyncBody): Promise<SyncResponse>;
  setPowerSaving(on: boolean): Promise<ArkView>;
  wake(userAnimalId: number): Promise<ArkView>;
  /** 수동 발전 1회 (requestId로 중복 반영 방지) */
  crank(requestId: string): Promise<CrankResponse>;
  getRules(): Promise<Rules>;
}
