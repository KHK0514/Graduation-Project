/**
 * 앱 전체가 쓰는 API 진입점.
 * EXPO_PUBLIC_DATA_SOURCE 하나로 실제 서버 ↔ 목업이 바뀐다 (src/config.ts).
 */
import { DATA_SOURCE } from '@/config';

import { mockApi } from './mock/mockApi';
import { serverApi } from './serverApi';
import type { ArkApi } from './types';

export const api: ArkApi = DATA_SOURCE === 'server' ? serverApi : mockApi;

export { ApiError, newRequestId } from './client';
export type * from './types';
