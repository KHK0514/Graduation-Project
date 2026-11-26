/** 방주 게임 API. 모든 경로는 사용자 식별 미들웨어를 거친 뒤 들어온다 (index.ts). */
import { Router } from 'express';
import { z } from 'zod';
import { userIdOf } from '../middleware/user.js';
import { IdParams, validate } from '../middleware/validate.js';
import { getArk, setPowerSaving, sync, wakeAnimal } from '../services/ark.js';
import { h } from './handle.js';

export const arkRouter = Router();

/** 방주 상태 조회 */
arkRouter.get('/ark', h(async (req) => getArk(userIdOf(req))));

/**
 * 접속 시 정산 (UC-01)
 * body: { requestId, steps?, from?, to? }
 *  - steps를 생략하면 걸음 없이 시간 경과분 소모만 정산
 *  - from·to가 겹치거나 미래인 경우 등은 400이 아니라 정산 결과의 rejectReasons로 알려 준다 (TB_STEP_SYNC에 기록)
 */
const SyncBody = z
  .object({
    requestId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'requestId는 영문·숫자·-·_ 1~64자여야 합니다.'),
    steps: z.number().int().min(0).max(2_147_483_647).nullish(), // 상한은 TB_STEP_SYNC.raw_steps(INT) 범위
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((b) => b.steps == null || (b.from !== undefined && b.to !== undefined), {
    message: 'steps를 보낼 때는 from, to가 필요합니다.',
    path: ['from'],
  });
type SyncBody = z.infer<typeof SyncBody>;

arkRouter.post(
  '/sync',
  validate({ body: SyncBody }),
  h(async (req) => {
    const b = req.body as SyncBody;
    const steps = b.steps == null ? null : { raw: b.steps, from: new Date(b.from!), to: new Date(b.to!) };
    return sync(userIdOf(req), { requestId: b.requestId, steps });
  }),
);

/** 절전 모드 전환 (UC-06) body: { on: boolean } — 데모는 문자열 "false"도 켜짐으로 처리했다 */
const PowerSavingBody = z.object({ on: z.boolean() });

arkRouter.post(
  '/ark/power-saving',
  validate({ body: PowerSavingBody }),
  h(async (req) => setPowerSaving(userIdOf(req), (req.body as z.infer<typeof PowerSavingBody>).on)),
);

/** 동면 동물 깨우기 (10Wh) */
arkRouter.post(
  '/animals/:id/wake',
  validate({ params: IdParams }),
  h(async (req) => wakeAnimal(userIdOf(req), Number(req.params.id))),
);
