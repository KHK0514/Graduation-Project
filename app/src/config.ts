/**
 * 앱 실행 설정 — .env 의 EXPO_PUBLIC_* 값 (.env.example 참고)
 * Expo는 빌드할 때 process.env.EXPO_PUBLIC_* 를 문자 그대로 치환하므로 점 표기로만 읽는다.
 */

export type DataSource = 'mock' | 'server';
export type StepMode = 'health-connect' | 'mock';
export type SyncTransport = 'sum' | 'hourly';

/** 목업 ↔ 실제 서버 전환 스위치 */
export const DATA_SOURCE: DataSource = process.env.EXPO_PUBLIC_DATA_SOURCE === 'server' ? 'server' : 'mock';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000').replace(/\/+$/, '');

export const DEFAULT_STEP_MODE: StepMode = process.env.EXPO_PUBLIC_STEP_MODE === 'mock' ? 'mock' : 'health-connect';

/** 서버가 1시간 단위를 받기 전까지 sum (docs/서버_수정요청.md 1번) */
export const SYNC_TRANSPORT: SyncTransport = process.env.EXPO_PUBLIC_SYNC_TRANSPORT === 'hourly' ? 'hourly' : 'sum';

/** 로그인 연동 전 임시 사용자 ID (서버 X-User-Id) */
export const DEMO_USER_ID = process.env.EXPO_PUBLIC_USER_ID ?? '1';

/** 걸음 소급 최대 기간 (Q18 확정: 3일) */
export const STEP_BACKFILL_MAX_MS = 3 * 24 * 60 * 60 * 1000;

/** 마지막 정산 후 이 시간 이상 지났거나 변화가 있을 때만 정산 요약 표시 */
export const SUMMARY_MIN_HOURS = 1;

export const API_TIMEOUT_MS = 8000;
