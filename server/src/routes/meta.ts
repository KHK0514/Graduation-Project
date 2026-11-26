/** 로그인 없이 부르는 API: 서버 상태 확인, 게임 수치 */
import { Router } from 'express';
import {
  ABANDON_AFTER_HOURS,
  BASE_CONSUME_PER_HOUR,
  DAILY_STEP_ENERGY_CAP,
  DEFAULT_MAX_ENERGY,
  DORMANT_EVERY_HOURS,
  LOW_POWER_RATIO,
  MAX_STEPS_PER_HOUR,
  POWER_SAVING_RATE,
  UNITS_PER_STEP,
  UNITS_PER_WH,
  WAKE_COST,
  WEATHER_TABLE,
  toWh,
} from '../rules.js';
import { h } from './handle.js';

export const metaRouter = Router();

metaRouter.get('/health', h(async () => ({ ok: true, time: new Date().toISOString() })));

/** 게임 수치. 숫자는 rules.ts 에서만 가져온다 (데모는 여기에 숫자를 직접 적어 두었다). */
metaRouter.get(
  '/rules',
  h(async () => ({
    stepsPerWh: UNITS_PER_WH / UNITS_PER_STEP,
    maxWh: toWh(DEFAULT_MAX_ENERGY),
    consumeWhPerHour: toWh(BASE_CONSUME_PER_HOUR),
    powerSavingRate: POWER_SAVING_RATE,
    dailyStepCapWh: toWh(DAILY_STEP_ENERGY_CAP),
    maxStepsPerHour: MAX_STEPS_PER_HOUR,
    lowPowerRatio: LOW_POWER_RATIO,
    dormantEveryHours: DORMANT_EVERY_HOURS,
    abandonAfterHours: ABANDON_AFTER_HOURS,
    wakeCostWh: toWh(WAKE_COST),
    weather: WEATHER_TABLE,
  })),
);
