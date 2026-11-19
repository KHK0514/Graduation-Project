import { API_URL } from './config';

export type ArkStatus = 'NORMAL' | 'LOW_POWER' | 'BLACKOUT';
export type AnimalState = 'ACTIVE' | 'DORMANT' | 'LEFT';
export type WeatherType = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW' | 'HEAT' | 'ALERT';

export interface ArkView {
  user: { id: number; nickname: string; totalSteps: number; lastSettledAt: string; lastStepSyncAt: string };
  weather: { type: WeatherType; label: string; consumeRate: number; stepBonusRate: number };
  ark: {
    energyWh: number;
    maxWh: number;
    percent: number;
    status: ArkStatus;
    powerSaving: boolean;
    blackoutSince: string | null;
  };
  animals: {
    id: number;
    animalId: number;
    name: string;
    description: string;
    rarity: string;
    sprite: string | null;
    state: AnimalState;
    affinity: number;
  }[];
  codex: { discovered: number; total: number };
}

export interface SettleSummary {
  elapsedHours: number;
  weather: WeatherType;
  consumedWh: number;
  rawSteps: number;
  acceptedSteps: number;
  chargedWh: number;
  wastedWh: number;
  rejectReasons: string[];
  statusBefore: ArkStatus;
  statusAfter: ArkStatus;
  blackoutHours: number;
  animalChanges: { id: number; name: string; from: AnimalState; to: AnimalState }[];
}

export interface SyncResponse {
  duplicated: boolean;
  summary: SettleSummary;
  state: ArkView;
}

export class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.code ?? 'HTTP_' + res.status, data.message ?? '요청에 실패했습니다.');
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('NETWORK', '서버에 연결할 수 없습니다.');
  } finally {
    clearTimeout(timer);
  }
}

/** 요청마다 고유 ID (네트워크 재시도 시 중복 정산 방지) */
export function newRequestId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const api = {
  getArk: () => call<ArkView>('GET', '/ark'),
  sync: (body: { requestId: string; steps?: number; from?: string; to?: string }) =>
    call<SyncResponse>('POST', '/sync', body),
  setPowerSaving: (on: boolean) => call<ArkView>('POST', '/ark/power-saving', { on }),
  wake: (userAnimalId: number) => call<ArkView>('POST', `/animals/${userAnimalId}/wake`),

  debug: {
    addSteps: (steps: number) => call<SyncResponse>('POST', '/debug/add-steps', { steps }),
    advance: (hours: number) => call<SyncResponse>('POST', '/debug/advance', { hours }),
    energy: (wh: number) => call<ArkView>('POST', '/debug/energy', { wh }),
    weather: (type: WeatherType) => call<ArkView>('POST', '/debug/weather', { type }),
    reset: () => call<ArkView>('POST', '/debug/reset'),
  },
};
