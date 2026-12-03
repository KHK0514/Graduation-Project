/**
 * 걸음 읽은 결과 → POST /api/sync 요청 본문.
 * 지금은 합계(sum), 서버가 바뀌면 EXPO_PUBLIC_SYNC_TRANSPORT=hourly 로 1시간 단위를 그대로 보낸다.
 */
import type { SyncBody } from '@/api/types';
import { SYNC_TRANSPORT, type SyncTransport } from '@/config';
import type { StepRead } from '@/features/steps/stepReader';

export function buildSyncBody(
  requestId: string,
  read: StepRead,
  regionCode: string | null,
  transport: SyncTransport = SYNC_TRANSPORT,
): SyncBody {
  // 걸음을 못 읽어도 시간 경과분 소모는 정산한다 (UC-01 대안 흐름)
  if (!read.ok) return transport === 'hourly' ? { requestId, regionCode, hours: [] } : { requestId };

  if (transport === 'hourly') return { requestId, regionCode, hours: read.hours };

  return {
    requestId,
    steps: read.sinceFrom,
    from: read.from.toISOString(),
    to: read.to.toISOString(),
  };
}
