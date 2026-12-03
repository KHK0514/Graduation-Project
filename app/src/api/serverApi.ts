import { call } from './client';
import type { ArkApi, ArkView, CrankResponse, Rules, SyncResponse } from './types';

/** 실제 서버 (server/src/routes.ts) */
export const serverApi: ArkApi = {
  getArk: () => call<ArkView>('GET', '/ark'),
  sync: (body) => call<SyncResponse>('POST', '/sync', body),
  setPowerSaving: (on) => call<ArkView>('POST', '/ark/power-saving', { on }),
  wake: (userAnimalId) => call<ArkView>('POST', `/animals/${userAnimalId}/wake`),
  // 서버에 아직 없음 (docs/서버_수정요청.md 9번). 앱은 서버 모드에서 이 호출을 막아 둔다
  crank: (requestId) => call<CrankResponse>('POST', '/ark/crank', { requestId }),
  getRules: () => call<Rules>('GET', '/rules'),
};
