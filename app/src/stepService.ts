/**
 * 걸음 수 서비스 — 화면 코드는 Health Connect를 직접 부르지 않고 이 파일의 함수만 사용한다.
 *
 *   checkAvailability()  Health Connect 사용 가능 여부
 *   requestPermission()  걸음 읽기 권한 요청
 *   hasPermission()      권한 상태 확인
 *   getSteps(from, to)   기간 걸음 수 (집계값, 실패 시 null + 이유)
 *
 * 'mock' 모드에서는 Health Connect 대신 addMockSteps()로 쌓아 둔 걸음을 돌려준다.
 */
import { Linking, Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  requestPermission as hcRequestPermission,
} from 'react-native-health-connect';
import { DEFAULT_STEP_MODE } from './config';

export type StepMode = 'health-connect' | 'mock';

export type Availability =
  | 'AVAILABLE'
  | 'NOT_INSTALLED' // 안드로이드 14 미만에서 Health Connect 앱이 없음
  | 'UPDATE_REQUIRED'
  | 'UNSUPPORTED'; // 안드로이드가 아니거나 지원하지 않는 기기

export type StepFailReason = Availability | 'NO_PERMISSION' | 'ERROR';

export type StepResult = { ok: true; steps: number } | { ok: false; reason: StepFailReason; message: string };

let mode: StepMode = DEFAULT_STEP_MODE;
let mockPending = 0;
let initialized = false;

export const getMode = () => mode;
export const setMode = (m: StepMode) => {
  mode = m;
};

/** 가짜 모드: 폰에서 걸은 것처럼 걸음을 쌓아 둔다. 다음 동기화 때 서버로 전송된다. */
export function addMockSteps(n: number) {
  mockPending += n;
}

const STEPS_READ = [{ accessType: 'read', recordType: 'Steps' }] as const;

export async function checkAvailability(): Promise<Availability> {
  if (mode === 'mock') return 'AVAILABLE';
  if (Platform.OS !== 'android') return 'UNSUPPORTED';
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return 'AVAILABLE';
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'UPDATE_REQUIRED';
    return 'NOT_INSTALLED';
  } catch {
    return 'UNSUPPORTED';
  }
}

async function ensureInit(): Promise<boolean> {
  if (initialized) return true;
  initialized = await initialize();
  return initialized;
}

export async function hasPermission(): Promise<boolean> {
  if (mode === 'mock') return true;
  try {
    if (!(await ensureInit())) return false;
    const granted = await getGrantedPermissions();
    return granted.some((p) => p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

export async function requestPermission(): Promise<boolean> {
  if (mode === 'mock') return true;
  try {
    if (!(await ensureInit())) return false;
    const granted = await hcRequestPermission([...STEPS_READ]);
    return granted.some((p) => p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

/** Health Connect 설치·업데이트 화면 (Play 스토어) 열기 */
export function openInstallPage() {
  Linking.openURL('market://details?id=com.google.android.apps.healthdata').catch(() =>
    Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'),
  );
}

/**
 * from ~ to 사이 걸음 수.
 * 여러 앱(삼성 헬스, 워치 등)이 같은 걸음을 기록해도 중복되지 않도록
 * 기록을 하나하나 더하지 않고 Health Connect의 집계(aggregate) 값을 쓴다.
 */
export async function getSteps(from: Date, to: Date): Promise<StepResult> {
  if (mode === 'mock') {
    const steps = mockPending;
    mockPending = 0;
    return { ok: true, steps };
  }

  const availability = await checkAvailability();
  if (availability !== 'AVAILABLE') {
    return { ok: false, reason: availability, message: 'Health Connect를 사용할 수 없습니다.' };
  }
  if (!(await hasPermission())) {
    return { ok: false, reason: 'NO_PERMISSION', message: '걸음 수 읽기 권한이 없습니다.' };
  }
  if (to.getTime() <= from.getTime()) return { ok: true, steps: 0 };

  try {
    const result = await aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() },
    });
    return { ok: true, steps: Math.max(0, Math.floor(result.COUNT_TOTAL ?? 0)) };
  } catch (e) {
    return { ok: false, reason: 'ERROR', message: String(e) };
  }
}
