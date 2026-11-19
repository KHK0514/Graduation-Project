import { NextFunction, Request, Response, Router } from 'express';
import {
  AppError,
  debugAddSteps,
  debugAdvance,
  debugReset,
  debugSetEnergy,
  debugSetWeather,
  getArk,
  setPowerSaving,
  sync,
  wakeAnimal,
} from './arkService.js';
import { WEATHER_TABLE, isWeatherType } from './rules.js';

/** 데모는 로그인 없이 고정 사용자 1번을 쓴다. (헤더 X-User-Id 로 바꿀 수 있음) */
function userIdOf(req: Request): number {
  const id = Number(req.header('X-User-Id') ?? 1);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'INVALID_USER', 'X-User-Id가 올바르지 않습니다.');
  return id;
}

/** async 핸들러의 오류를 Express 오류 처리기로 넘긴다 */
const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).then((body) => res.json(body)).catch(next);

export const api = Router();

api.get('/health', h(async () => ({ ok: true, time: new Date().toISOString() })));

api.get('/rules', h(async () => ({
  stepsPerWh: 100,
  maxWh: 200,
  consumeWhPerHour: 1,
  dailyStepCapWh: 150,
  maxStepsPerHour: 12000,
  lowPowerRatio: 0.3,
  dormantEveryHours: 24,
  abandonAfterHours: 72,
  wakeCostWh: 10,
  weather: WEATHER_TABLE,
})));

/** 방주 상태 조회 */
api.get('/ark', h(async (req) => getArk(userIdOf(req))));

/**
 * 접속 시 정산 (UC-01)
 * body: { requestId, steps?, from?, to? }
 *  - steps를 생략하면 걸음 없이 시간 경과분 소모만 정산
 */
api.post('/sync', h(async (req) => sync(userIdOf(req), req.body ?? {})));

/** 절전 모드 전환 (UC-06) body: { on: boolean } */
api.post('/ark/power-saving', h(async (req) => setPowerSaving(userIdOf(req), !!req.body?.on)));

/** 동면 동물 깨우기 (10Wh) */
api.post('/animals/:id/wake', h(async (req) => wakeAnimal(userIdOf(req), Number(req.params.id))));

// --- 시연용 API -------------------------------------------------------------
// 본 개발에서는 환경 변수 ENABLE_DEBUG_API=false 로 끈다.
export const debug = Router();

debug.post('/add-steps', h(async (req) => debugAddSteps(userIdOf(req), Number(req.body?.steps ?? 1000))));
debug.post('/advance', h(async (req) => debugAdvance(userIdOf(req), Number(req.body?.hours ?? 24))));
debug.post('/energy', h(async (req) => debugSetEnergy(userIdOf(req), Number(req.body?.wh))));
debug.post(
  '/weather',
  h(async (req) => {
    const type = req.body?.type;
    if (!isWeatherType(type)) throw new AppError(400, 'INVALID_WEATHER', `type은 ${Object.keys(WEATHER_TABLE).join(', ')} 중 하나`);
    return debugSetWeather(userIdOf(req), type);
  }),
);
debug.post('/reset', h(async (req) => debugReset(userIdOf(req))));
