/**
 * Health Connect 걸음 연동 (1단계: 가용성·권한·시간대별 집계 확인)
 * - 레코드 직접 합산 금지 → aggregateGroupByDuration 사용 (폰·워치 중복 제거는 Health Connect가 처리)
 * - 버킷마다 dataOrigins 기록 (조작 방어용)
 */
import { Platform } from 'react-native';
import {
  aggregateGroupByDuration,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

export type HcAvailability = 'available' | 'notInstalled' | 'updateRequired' | 'unsupported';

export type HourlySteps = {
  /** 버킷 시작 시각 (ISO) */
  hourStart: string;
  steps: number;
  dataOrigins: string[];
};

const STEPS_READ = { accessType: 'read', recordType: 'Steps' } as const;

export async function getAvailability(): Promise<HcAvailability> {
  if (Platform.OS !== 'android') return 'unsupported';
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return 'available';
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'updateRequired';
  return 'notInstalled';
}

let initialized = false;
async function ensureInitialized() {
  if (!initialized) initialized = await initialize();
  if (!initialized) throw new Error('Health Connect 초기화 실패');
}

export async function hasStepPermission(): Promise<boolean> {
  await ensureInitialized();
  const granted = await getGrantedPermissions();
  return granted.some((p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
}

export async function requestStepPermission(): Promise<boolean> {
  await ensureInitialized();
  const granted = await requestPermission([STEPS_READ]);
  return granted.some((p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
}

export { openHealthConnectSettings };

/** from 이후를 1시간 단위로 집계 */
export async function readHourlySteps(from: Date, to: Date = new Date()): Promise<HourlySteps[]> {
  await ensureInitialized();
  const buckets = await aggregateGroupByDuration({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() },
    timeRangeSlicer: { duration: 'HOURS', length: 1 },
  });
  return buckets.map((b) => ({
    hourStart: b.startTime,
    steps: b.result.COUNT_TOTAL ?? 0,
    dataOrigins: b.result.dataOrigins ?? [],
  }));
}

/** 기기 시간 기준 오늘 0시 */
export function startOfToday(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** 걸음이 0일 때 삼성 헬스 공유 안내를 띄울지 */
export function isSamsungDevice(): boolean {
  if (Platform.OS !== 'android') return false;
  const c = Platform.constants as { Manufacturer?: string; Brand?: string };
  return `${c.Manufacturer ?? ''} ${c.Brand ?? ''}`.toLowerCase().includes('samsung');
}
