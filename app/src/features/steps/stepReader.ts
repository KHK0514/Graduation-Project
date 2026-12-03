/**
 * 걸음 읽기 — 화면·정산 코드는 Health Connect를 직접 부르지 않고 이 파일만 쓴다.
 * (참고: docs/ark-demo/app/src/stepService.ts. 단, 총합 1개가 아니라 1시간 단위로 읽는다.)
 *
 * readSince(from, to)
 *   - hours: floorHour(from)부터 **정시 기준 1시간 단위** 걸음. 칸마다 dataOrigins 포함.
 *            서버가 1시간 단위를 받게 되면 그대로 보낸다 (서버는 같은 시간의 증가분만 인정).
 *   - sinceFrom: 정확히 from~to 사이 걸음. 지금 서버(합계 1개)에 보낼 값.
 *            = 1시간 칸 합계 − [floorHour(from), from) 구간 걸음  → 이미 보낸 걸음과 겹치지 않는다.
 *   레코드를 직접 더하지 않고 Health Connect 집계를 써서 폰·워치 중복을 막는다 (팀 합의 3번).
 */
import { aggregateGroupByDuration } from 'react-native-health-connect';

import type { HourlyStep } from '@/api/types';
import { DEFAULT_STEP_MODE, type StepMode } from '@/config';

import { getAvailability, hasStepPermission, requestStepPermission, startOfToday, type HcAvailability } from './healthConnect';

const HOUR = 3_600_000;
export const floorHour = (t: number) => Math.floor(t / HOUR) * HOUR;

export type StepFailReason = 'NOT_INSTALLED' | 'UPDATE_REQUIRED' | 'UNSUPPORTED' | 'NO_PERMISSION' | 'ERROR';

export type StepRead =
  | { ok: true; hours: HourlyStep[]; sinceFrom: number; from: Date; to: Date }
  | { ok: false; reason: StepFailReason; message: string };

// ── 모드 ─────────────────────────────────────────────
let mode: StepMode = DEFAULT_STEP_MODE;
export const getStepMode = () => mode;
export const setStepMode = (m: StepMode) => {
  mode = m;
};

/** 가짜 모드: 아직 보내지 않은 걸음 (정시 → 걸음) */
const mockPending = new Map<number, number>();
let mockToday = 0;
export function addMockSteps(n: number) {
  const h = floorHour(Date.now());
  mockPending.set(h, (mockPending.get(h) ?? 0) + n);
  mockToday += n;
}
/** 전송이 실패했을 때 가짜 걸음을 되돌린다 */
export function restoreMockSteps(hours: HourlyStep[]) {
  for (const h of hours) {
    const at = Date.parse(h.hourStart);
    mockPending.set(at, (mockPending.get(at) ?? 0) + h.steps);
  }
}

// ── 공통 ─────────────────────────────────────────────
const AVAIL_FAIL: Record<Exclude<HcAvailability, 'available'>, StepFailReason> = {
  notInstalled: 'NOT_INSTALLED',
  updateRequired: 'UPDATE_REQUIRED',
  unsupported: 'UNSUPPORTED',
};

async function ensureReadable(): Promise<StepRead | null> {
  const a = await getAvailability().catch(() => 'unsupported' as const);
  if (a !== 'available') return { ok: false, reason: AVAIL_FAIL[a], message: 'Health Connect를 사용할 수 없어요.' };
  if (!(await hasStepPermission().catch(() => false))) {
    return { ok: false, reason: 'NO_PERMISSION', message: '걸음 읽기 권한이 없어요.' };
  }
  return null;
}

async function hourly(from: number, to: number): Promise<HourlyStep[]> {
  if (to <= from) return [];
  const buckets = await aggregateGroupByDuration({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString() },
    timeRangeSlicer: { duration: 'HOURS', length: 1 },
  });
  return buckets
    .map((b) => ({
      hourStart: new Date(floorHour(Date.parse(b.startTime))).toISOString(),
      steps: Math.max(0, Math.floor(b.result.COUNT_TOTAL ?? 0)),
      dataOrigins: b.result.dataOrigins ?? [],
    }))
    .filter((h) => h.steps > 0 || h.dataOrigins.length > 0);
}

async function between(from: number, to: number): Promise<number> {
  if (to <= from) return 0;
  // 1시간 미만 구간 → 칸이 하나 나온다
  const [b] = await aggregateGroupByDuration({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString() },
    timeRangeSlicer: { duration: 'HOURS', length: 1 },
  });
  return Math.max(0, Math.floor(b?.result.COUNT_TOTAL ?? 0));
}

// ── 공개 함수 ─────────────────────────────────────────

/** 마지막 동기화 이후 걸음 (정산용) */
export async function readSince(from: Date, to: Date = new Date()): Promise<StepRead> {
  if (mode === 'mock') {
    const hours = [...mockPending.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([at, steps]) => ({ hourStart: new Date(at).toISOString(), steps, dataOrigins: ['mock'] }));
    mockPending.clear();
    return { ok: true, hours, sinceFrom: hours.reduce((s, h) => s + h.steps, 0), from, to };
  }

  const blocked = await ensureReadable();
  if (blocked) return blocked;
  try {
    const f = from.getTime();
    const t = to.getTime();
    const start = floorHour(f);
    const hours = await hourly(start, t);
    const before = await between(start, Math.min(f, t));
    const total = hours.reduce((s, h) => s + h.steps, 0);
    return { ok: true, hours, sinceFrom: Math.max(0, total - before), from, to };
  } catch (e) {
    return { ok: false, reason: 'ERROR', message: e instanceof Error ? e.message : String(e) };
  }
}

/** 오늘(기기 시간 0시부터) 걸음 — 상단 표시창용 */
export async function readToday(): Promise<number | null> {
  if (mode === 'mock') return mockToday;
  if (await ensureReadable()) return null;
  try {
    const hours = await hourly(startOfToday().getTime(), Date.now());
    return hours.reduce((s, h) => s + h.steps, 0);
  } catch {
    return null;
  }
}

/** 권한 요청 (가짜 모드는 항상 허용) */
export async function requestPermission(): Promise<boolean> {
  if (mode === 'mock') return true;
  if ((await getAvailability().catch(() => 'unsupported')) !== 'available') return false;
  return requestStepPermission().catch(() => false);
}
