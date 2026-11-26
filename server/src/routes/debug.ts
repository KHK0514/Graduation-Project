/**
 * 시연용 API (/api/debug/*). ENABLE_DEBUG_API=true 일 때만 등록된다 (app.ts).
 * 배포 환경에서는 반드시 false.
 */
import { Router } from 'express';
import { z } from 'zod';
import { userIdOf } from '../middleware/user.js';
import { validate } from '../middleware/validate.js';
import { WEATHER_TYPES, WeatherType } from '../rules.js';
import { debugAddSteps, debugAdvance, debugReset, debugSetEnergy, debugSetWeather } from '../services/debug.js';
import { h } from './handle.js';

export const debugRouter = Router();

const AddStepsBody = z.object({ steps: z.number().int().min(1).max(100_000).default(1000) });
const AdvanceBody = z.object({ hours: z.number().positive().max(24 * 7).default(24) });
const EnergyBody = z.object({ wh: z.number().min(0) }); // 최대 용량을 넘으면 서비스에서 최대치로 맞춤
const WeatherBody = z.object({ type: z.enum(WEATHER_TYPES as [WeatherType, ...WeatherType[]]) });

debugRouter.post(
  '/add-steps',
  validate({ body: AddStepsBody }),
  h(async (req) => debugAddSteps(userIdOf(req), (req.body as z.infer<typeof AddStepsBody>).steps)),
);
debugRouter.post(
  '/advance',
  validate({ body: AdvanceBody }),
  h(async (req) => debugAdvance(userIdOf(req), (req.body as z.infer<typeof AdvanceBody>).hours)),
);
debugRouter.post(
  '/energy',
  validate({ body: EnergyBody }),
  h(async (req) => debugSetEnergy(userIdOf(req), (req.body as z.infer<typeof EnergyBody>).wh)),
);
debugRouter.post(
  '/weather',
  validate({ body: WeatherBody }),
  h(async (req) => debugSetWeather(userIdOf(req), (req.body as z.infer<typeof WeatherBody>).type)),
);
debugRouter.post('/reset', h(async (req) => debugReset(userIdOf(req))));
