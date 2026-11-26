/**
 * 시연용 서비스 (교수님 앞에서 실제로 걷거나 하루를 기다릴 수 없으므로).
 * routes/debug.ts 에서만 쓰며, ENABLE_DEBUG_API=true 일 때만 등록된다. 배포 환경에서는 반드시 끈다.
 */
import { withTx } from '../db.js';
import { DEFAULT_MAX_ENERGY, UNITS_PER_WH, WeatherType } from '../rules.js';
import { statusOf } from '../settlement.js';
import { ArkView, SyncResponse, loadUser, settleLocked, view } from './ark.js';

/** sql/seed/dev_seed.sql 의 시작 전력과 같게 유지 (120Wh) */
const DEMO_INITIAL_ENERGY = 120 * UNITS_PER_WH;

/**
 * 걸음 추가: 마지막 걸음 조회 시점에 걸은 것으로 처리.
 * 걸음 조회 시점(last_step_sync_at)은 바꾸지 않아, 실제 Health Connect 걸음도 그대로 반영된다.
 */
export async function debugAddSteps(userId: number, steps: number): Promise<SyncResponse> {
  return withTx(async (conn) => {
    const now = new Date();
    const { user } = await loadUser(conn, userId, true);
    const at = user.last_step_sync_at;
    const summary = await settleLocked(conn, userId, now, { raw: steps, from: at, to: at });
    return { duplicated: false, summary, state: await view(conn, userId) };
  });
}

/**
 * 시간 경과: 마지막 정산 시각·방전 시작 시각·기록 시각을 과거로 당긴 뒤 정산한다.
 * (걸음 조회 시점은 그대로 두어 실제 Health Connect 걸음이 중복 반영되지 않게 함)
 */
export async function debugAdvance(userId: number, hours: number): Promise<SyncResponse> {
  const minutes = Math.round(hours * 60);
  return withTx(async (conn) => {
    await loadUser(conn, userId, true);
    await conn.query(
      'UPDATE TB_USER SET last_settled_at = DATE_SUB(last_settled_at, INTERVAL ? MINUTE) WHERE user_id = ?',
      [minutes, userId],
    );
    await conn.query(
      'UPDATE TB_ARK SET blackout_since = DATE_SUB(blackout_since, INTERVAL ? MINUTE) WHERE user_id = ? AND blackout_since IS NOT NULL',
      [minutes, userId],
    );
    await conn.query('UPDATE TB_ENERGY_LOG SET created_at = DATE_SUB(created_at, INTERVAL ? MINUTE) WHERE user_id = ?', [
      minutes,
      userId,
    ]);
    // 동물 상태 변경 시각도 함께 당긴다 (이번 방전 중 이탈 여부를 blackout_since와 비교하기 때문)
    await conn.query(
      'UPDATE TB_USER_ANIMAL SET state_changed_at = DATE_SUB(state_changed_at, INTERVAL ? MINUTE) WHERE user_id = ?',
      [minutes, userId],
    );
    const summary = await settleLocked(conn, userId, new Date(), null);
    return { duplicated: false, summary, state: await view(conn, userId) };
  });
}

export async function debugSetWeather(userId: number, weather: WeatherType): Promise<ArkView> {
  return withTx(async (conn) => {
    await settleLocked(conn, userId, new Date(), null); // 바뀌기 전 날씨로 먼저 정산
    await conn.query('UPDATE TB_USER SET weather_type = ? WHERE user_id = ?', [weather, userId]);
    return view(conn, userId);
  });
}

export async function debugSetEnergy(userId: number, wh: number): Promise<ArkView> {
  return withTx(async (conn) => {
    const now = new Date();
    await settleLocked(conn, userId, now, null);
    const { ark } = await loadUser(conn, userId, true);
    const energy = Math.max(0, Math.min(Number(ark.max_energy), Math.round(wh * UNITS_PER_WH)));
    const status = statusOf(energy, Number(ark.max_energy));
    await conn.query('UPDATE TB_ARK SET current_energy = ?, status = ?, blackout_since = ? WHERE user_id = ?', [
      energy,
      status,
      status === 'BLACKOUT' ? (ark.blackout_since ?? now) : null,
      userId,
    ]);
    return view(conn, userId);
  });
}

/** 데모 처음 상태로 되돌리기 (120Wh, 동물 2마리 활동 중, 맑음) */
export async function debugReset(userId: number): Promise<ArkView> {
  return withTx(async (conn) => {
    const now = new Date();
    await loadUser(conn, userId, true);
    await conn.query('DELETE FROM TB_ENERGY_LOG WHERE user_id = ?', [userId]);
    await conn.query('DELETE FROM TB_STEP_SYNC WHERE user_id = ?', [userId]);
    await conn.query(
      `UPDATE TB_USER SET weather_type = 'CLEAR', total_steps = 0, last_settled_at = ?, last_step_sync_at = ?
        WHERE user_id = ?`,
      [now, now, userId],
    );
    await conn.query(
      `UPDATE TB_ARK SET current_energy = ?, max_energy = ?, status = 'NORMAL', power_saving = FALSE, blackout_since = NULL
        WHERE user_id = ?`,
      [DEMO_INITIAL_ENERGY, DEFAULT_MAX_ENERGY, userId],
    );
    await conn.query(`UPDATE TB_USER_ANIMAL SET state = 'ACTIVE', affinity = 0, state_changed_at = ? WHERE user_id = ?`, [
      now,
      userId,
    ]);
    return view(conn, userId);
  });
}
