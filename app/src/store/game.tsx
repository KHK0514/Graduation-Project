/**
 * 게임 상태.
 * - 전력·날씨·동물·도감 수는 서버(또는 목업 API) 응답으로 채운다 → applyArk (features/sync/mapArkView.ts)
 * - 부화기·탐색·로그인은 서버 API가 아직 없어 여기서 목업으로 계산한다 (화면 흐름 확인용).
 */
import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';

import type { SettleSummary } from '@/api/types';
import type { WeatherCondition } from '@/components/hud/status';
import { DATA_SOURCE } from '@/config';
import { DEX_TOTAL } from '@/data/species';
import type { StepFailReason } from '@/features/steps/stepReader';

export type AnimalStatus = 'ACTIVE' | 'DORMANT' | 'LEFT';

export type Animal = {
  id: string;
  speciesCode: string;
  status: AnimalStatus;
  /** 서버 user_animal_id (깨우기 API용) */
  serverId?: number;
};

/** 앱에 그림이 없는 종(서버 사전에만 있는 종)의 이름·설명 */
export type SpeciesExtra = Record<string, { nameKo: string; description: string }>;

export type SyncStatus =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'ok'; at: string }
  /** 서버에 닿지 못함 → 마지막 상태를 읽기 전용으로 표시 (UC-01 예외 흐름) */
  | { kind: 'offline'; message: string }
  | { kind: 'error'; message: string };

export type Settings = {
  bgm: boolean;
  sfx: boolean;
  vibration: boolean;
  notifyLowPower: boolean;
  notifyRestore: boolean;
  quietHours: boolean;
};

export type GameState = {
  session: { loggedIn: boolean; provider?: 'kakao' | 'naver' | 'google' };
  onboarded: boolean;
  region: { code: string | null; source: 'GPS' | 'MANUAL' | null };
  stepPermission: 'granted' | 'denied' | 'unknown';
  power: {
    wh: number;
    capacityWh: number;
    reserveWh: number;
    reserveCapWh: number;
    powerSave: boolean;
    /** 방전 시작 시각 (서버 ark.blackoutSince, 방전 중이 아니면 null) */
    blackoutSince: string | null;
    /** 수동 발전 오늘 사용 횟수 / 하루 한도 (Q11) */
    manualCharge: { usedToday: number; dailyLimit: number };
  };
  todaySteps: number;
  weather: { kind: 'ok'; condition: WeatherCondition } | { kind: 'alert' } | { kind: 'unknown' };
  incubator: { injectedWh: number; requiredWh: number; nextSpeciesCode: string };
  lastRestoredCode: string | null;
  animals: Animal[];
  dex: Record<string, { firstRestoredAt: string; count: number }>;
  explore: { sectorName: string; nextSectorName: string; progressPct: number; lastGainPct: number };
  settings: Settings;
  sync: SyncStatus;
  /** 마지막으로 걸음을 못 읽은 이유 (권한 없음·미설치 등) */
  stepFail: StepFailReason | null;
  lastSummary: SettleSummary | null;
  speciesExtra: SpeciesExtra;
  dexTotal: number;
};

const MOCK_DEX: GameState['dex'] = {
  'holland-lop': { firstRestoredAt: '2026-11-01', count: 1 },
  'fennec-fox': { firstRestoredAt: '2026-11-05', count: 1 },
  'leopard-gecko': { firstRestoredAt: '2026-11-09', count: 1 },
};

const initialState: GameState = {
  session: { loggedIn: false },
  onboarded: false,
  region: { code: null, source: null },
  stepPermission: 'unknown',
  // Figma 예시 값
  power: { wh: 136, capacityWh: 200, reserveWh: 0, reserveCapWh: 100, powerSave: false, blackoutSince: null, manualCharge: { usedToday: 0, dailyLimit: 10 } },
  todaySteps: 4280,
  weather: { kind: 'ok', condition: 'CLEAR' },
  incubator: { injectedWh: 60, requiredWh: 100, nextSpeciesCode: 'holland-lop' },
  lastRestoredCode: null,
  // 첫 정산 전 자리값. 실제 서버 모드에서는 비워 두고 서버 응답만 쓴다
  animals:
    DATA_SOURCE === 'mock'
      ? [
          { id: 'a1', speciesCode: 'holland-lop', status: 'ACTIVE' },
          { id: 'a2', speciesCode: 'fennec-fox', status: 'ACTIVE' },
          { id: 'a3', speciesCode: 'leopard-gecko', status: 'ACTIVE' },
        ]
      : [],
  dex: DATA_SOURCE === 'mock' ? MOCK_DEX : {},
  explore: { sectorName: '주거 폐허', nextSectorName: '지하철', progressPct: 35, lastGainPct: 0 },
  settings: { bgm: true, sfx: true, vibration: true, notifyLowPower: true, notifyRestore: true, quietHours: true },
  sync: { kind: 'idle' },
  stepFail: null,
  lastSummary: null,
  speciesExtra: {},
  dexTotal: DEX_TOTAL,
};

/** 서버 응답에서 온 값 (mapArkView 결과) */
export type ArkPatch = Pick<GameState, 'animals' | 'dex' | 'weather' | 'speciesExtra' | 'dexTotal'> & {
  power: Pick<GameState['power'], 'wh' | 'capacityWh' | 'powerSave' | 'blackoutSince' | 'manualCharge'>;
};

/** 한 번에 주입하는 양 (Figma 03: 20Wh) */
export const INJECT_STEP_WH = 20;

type Action =
  | { type: 'login'; provider: 'kakao' | 'naver' | 'google' }
  | { type: 'logout' }
  | { type: 'finishOnboarding' }
  | { type: 'setRegion'; code: string; source: 'GPS' | 'MANUAL' }
  | { type: 'setStepPermission'; value: GameState['stepPermission'] }
  /** hatchCode: 이번 주입으로 복원이 끝날 때 태어날 종 (화면에서 미리 뽑아 넘긴다 — 리듀서 안에서 랜덤 금지) */
  | { type: 'inject'; hatchCode?: string }
  | { type: 'runExplore' }
  | { type: 'setSetting'; key: keyof Settings; value: boolean }
  | { type: 'syncStart' }
  | { type: 'syncFailed'; offline: boolean; message: string }
  | {
      type: 'applyArk';
      patch: ArkPatch;
      summary?: SettleSummary | null;
      todaySteps?: number | null;
      stepFail?: StepFailReason | null;
      synced?: boolean;
    }
  | { type: 'clearSummary' };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'login':
      return { ...state, session: { loggedIn: true, provider: action.provider } };
    case 'logout':
      return { ...initialState };
    case 'finishOnboarding':
      return { ...state, onboarded: true };
    case 'setRegion':
      return { ...state, region: { code: action.code, source: action.source } };
    case 'setStepPermission':
      return { ...state, stepPermission: action.value };
    case 'inject': {
      const { power, incubator } = state;
      if (power.powerSave || power.wh < INJECT_STEP_WH) return state;
      const injected = Math.min(incubator.requiredWh, incubator.injectedWh + INJECT_STEP_WH);
      const next = { ...state, power: { ...power, wh: power.wh - INJECT_STEP_WH } };
      if (injected < incubator.requiredWh) {
        return { ...next, incubator: { ...incubator, injectedWh: injected } };
      }
      // 복원 완료 (목업: 화면에서 뽑은 종을 부화, 중복이면 한 마리 더 — Q12·Q13)
      const code = action.hatchCode ?? incubator.nextSpeciesCode;
      const prev = state.dex[code];
      return {
        ...next,
        lastRestoredCode: code,
        incubator: { ...incubator, injectedWh: 0 },
        animals: [...state.animals, { id: `local-${Date.now()}`, speciesCode: code, status: 'ACTIVE' }],
        dex: {
          ...state.dex,
          [code]: { firstRestoredAt: prev?.firstRestoredAt ?? new Date().toISOString().slice(0, 10), count: (prev?.count ?? 0) + 1 },
        },
      };
    }
    case 'runExplore': {
      const gain = 10; // Figma 06: 35% → 45%. 규칙은 6단계에서 확정 (Q14)
      const progressPct = Math.min(100, state.explore.progressPct + gain);
      return { ...state, explore: { ...state.explore, progressPct, lastGainPct: progressPct - state.explore.progressPct } };
    }
    case 'setSetting':
      return { ...state, settings: { ...state.settings, [action.key]: action.value } };
    case 'syncStart':
      return { ...state, sync: { kind: 'syncing' } };
    case 'syncFailed':
      return {
        ...state,
        sync: action.offline ? { kind: 'offline', message: action.message } : { kind: 'error', message: action.message },
      };
    case 'applyArk': {
      const { patch } = action;
      // 부화기 목업으로 생긴 종(dex)은 서버 도감과 합친다
      const dex = { ...state.dex, ...patch.dex };
      return {
        ...state,
        power: { ...state.power, ...patch.power },
        weather: patch.weather,
        // 부화기 목업으로 생긴 동물(local-)은 서버 목록에 없으므로 유지
        animals: [...patch.animals, ...state.animals.filter((a) => a.id.startsWith('local-'))],
        dex,
        speciesExtra: { ...state.speciesExtra, ...patch.speciesExtra },
        dexTotal: patch.dexTotal,
        todaySteps: action.todaySteps ?? state.todaySteps,
        stepFail: action.stepFail === undefined ? state.stepFail : action.stepFail,
        stepPermission:
          action.stepFail === 'NO_PERMISSION' ? 'denied' : action.stepFail === null ? 'granted' : state.stepPermission,
        lastSummary: action.summary === undefined ? state.lastSummary : action.summary,
        sync: action.synced ? { kind: 'ok', at: new Date().toISOString() } : state.sync.kind === 'syncing' ? { kind: 'idle' } : state.sync,
      };
    }
    case 'clearSummary':
      return { ...state, lastSummary: null };
  }
}

type Ctx = { state: GameState; dispatch: (a: Action) => void };
const GameContext = createContext<Ctx | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): Ctx {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
