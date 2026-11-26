/**
 * DB와 정산 엔진을 연결하는 서비스 계층.
 * 정산 규칙 자체는 settlement.ts 에만 있고, 여기서는 읽기·쓰기만 담당한다.
 */
import type { RowDataPacket } from 'mysql2/promise';
import { Conn, pool, withTx } from './db.js';
import {
  AnimalState,
  ArkStatus,
  DEFAULT_MAX_ENERGY,
  WAKE_COST,
  WEATHER_TABLE,
  WeatherType,
  startOfTodayKst,
  toWh,
} from './rules.js';
import { SettleSummary, settle, statusOf } from './settlement.js';

export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

interface UserRow extends RowDataPacket {
  user_id: number;
  nickname: string;
  weather_type: WeatherType;
  total_steps: number;
  last_settled_at: Date;
  last_step_sync_at: Date;
}
interface ArkRow extends RowDataPacket {
  current_energy: number;
  max_energy: number;
  status: ArkStatus;
  power_saving: number;
  blackout_since: Date | null;
}
interface AnimalRow extends RowDataPacket {
  user_animal_id: number;
  animal_id: number;
  name: string;
  description: string;
  rarity: string;
  sprite_path: string | null;
  state: AnimalState;
  affinity: number;
  state_changed_at: Date;
}

// ---------------------------------------------------------------------------
// 조회
// ---------------------------------------------------------------------------

async function loadUser(conn: Conn, userId: number, lock = false) {
  const forUpdate = lock ? ' FOR UPDATE' : '';
  const [users] = await conn.query<UserRow[]>(`SELECT * FROM TB_USER WHERE user_id = ?${forUpdate}`, [userId]);
  if (!users[0]) throw new AppError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
  const [arks] = await conn.query<ArkRow[]>(`SELECT * FROM TB_ARK WHERE user_id = ?${forUpdate}`, [userId]);
  if (!arks[0]) throw new AppError(404, 'ARK_NOT_FOUND', '방주 정보가 없습니다.');
  const [animals] = await conn.query<AnimalRow[]>(
    `SELECT ua.user_animal_id, ua.animal_id, ua.state, ua.affinity, ua.state_changed_at,
            d.name, d.description, d.rarity, d.sprite_path
       FROM TB_USER_ANIMAL ua JOIN TB_ANIMAL_DICT d ON d.animal_id = ua.animal_id
      WHERE ua.user_id = ?
      ORDER BY ua.acquired_at, ua.user_animal_id${forUpdate}`,
    [userId],
  );
  return { user: users[0], ark: arks[0], animals };
}

function toView(user: UserRow, ark: ArkRow, animals: AnimalRow[], codexCount: number, dictCount: number) {
  const w = WEATHER_TABLE[user.weather_type];
  return {
    user: {
      id: user.user_id,
      nickname: user.nickname,
      totalSteps: Number(user.total_steps),
      lastSettledAt: user.last_settled_at.toISOString(),
      lastStepSyncAt: user.last_step_sync_at.toISOString(),
    },
    weather: { type: user.weather_type, label: w.label, consumeRate: w.consumeRate, stepBonusRate: w.stepBonusRate },
    ark: {
      energyWh: toWh(Number(ark.current_energy)),
      maxWh: toWh(Number(ark.max_energy)),
      percent: Math.round((Number(ark.current_energy) / Number(ark.max_energy)) * 1000) / 10,
      status: ark.status,
      powerSaving: !!ark.power_saving,
      blackoutSince: ark.blackout_since ? ark.blackout_since.toISOString() : null,
    },
    animals: animals.map((a) => ({
      id: a.user_animal_id,
      animalId: a.animal_id,
      name: a.name,
      description: a.description,
      rarity: a.rarity,
      sprite: a.sprite_path,
      state: a.state,
      affinity: a.affinity,
    })),
    codex: { discovered: codexCount, total: dictCount },
  };
}

export type ArkView = ReturnType<typeof toView>;

async function view(conn: Conn, userId: number): Promise<ArkView> {
  const { user, ark, animals } = await loadUser(conn, userId);
  const [[codex]] = await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM TB_CODEX WHERE user_id = ?', [userId]);
  const [[dict]] = await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM TB_ANIMAL_DICT');
  return toView(user, ark, animals, Number(codex.n), Number(dict.n));
}

export async function getArk(userId: number): Promise<ArkView> {
  const conn = await pool.getConnection();
  try {
    return await view(conn, userId);
  } finally {
    conn.release();
  }
}

// ---------------------------------------------------------------------------
// 정산 (UC-01)
// ---------------------------------------------------------------------------

export interface SyncRequest {
  requestId: string;
  steps?: number;
  from?: string;
  to?: string;
}

export interface SyncResponse {
  duplicated: boolean;
  summary: SettleSummary;
  state: ArkView;
}

/** 이미 잠긴 상태에서 정산 한 번 수행. 디버그 API도 재사용한다. */
async function settleLocked(
  conn: Conn,
  userId: number,
  now: Date,
  steps: { raw: number; from: Date; to: Date } | null,
): Promise<SettleSummary> {
  const { user, ark, animals } = await loadUser(conn, userId, true);

  const [[today]] = await conn.query<RowDataPacket[]>(
    `SELECT COALESCE(SUM(amount), 0) AS charged FROM TB_ENERGY_LOG
      WHERE user_id = ? AND type = 'STEP' AND created_at >= ?`,
    [userId, startOfTodayKst(now)],
  );

  const result = settle({
    now,
    lastSettledAt: user.last_settled_at,
    lastStepSyncAt: user.last_step_sync_at,
    weather: user.weather_type,
    chargedTodayUnits: Number(today.charged),
    steps,
    ark: {
      energy: Number(ark.current_energy),
      maxEnergy: Number(ark.max_energy),
      status: ark.status,
      powerSaving: !!ark.power_saving,
      blackoutSince: ark.blackout_since,
    },
    // LEFT 동물도 넘긴다: 이번 방전 중에 떠난 동물을 동면 마리 수에 세야 하기 때문 (엔진이 LEFT는 바꾸지 않음)
    animals: animals.map((a) => ({
      id: a.user_animal_id,
      name: a.name,
      state: a.state,
      stateChangedAt: a.state_changed_at,
    })),
  });

  await conn.query(
    `UPDATE TB_ARK SET current_energy = ?, status = ?, blackout_since = ? WHERE user_id = ?`,
    [result.ark.energy, result.ark.status, result.ark.blackoutSince, userId],
  );
  await conn.query(
    `UPDATE TB_USER SET last_settled_at = ?, last_step_sync_at = ?, total_steps = total_steps + ? WHERE user_id = ?`,
    // last_settled_at은 now가 아니라 settledUntil: 1unit 미만 자투리 시간을 다음 정산으로 넘긴다
    [result.settledUntil, result.lastStepSyncAt, result.acceptedSteps, userId],
  );
  for (const c of result.summary.animalChanges) {
    await conn.query(`UPDATE TB_USER_ANIMAL SET state = ?, state_changed_at = ? WHERE user_animal_id = ?`, [
      c.to,
      now,
      c.id,
    ]);
  }
  if (result.consumedUnits > 0) {
    await conn.query(`INSERT INTO TB_ENERGY_LOG (user_id, type, amount, created_at) VALUES (?, 'CONSUME', ?, ?)`, [
      userId,
      -result.consumedUnits,
      now,
    ]);
  }
  if (result.chargedUnits > 0) {
    await conn.query(`INSERT INTO TB_ENERGY_LOG (user_id, type, amount, created_at) VALUES (?, 'STEP', ?, ?)`, [
      userId,
      result.chargedUnits,
      now,
    ]);
  }
  return result.summary;
}

export async function sync(userId: number, req: SyncRequest): Promise<SyncResponse> {
  if (!req.requestId || typeof req.requestId !== 'string' || req.requestId.length > 64) {
    throw new AppError(400, 'INVALID_REQUEST_ID', 'requestId가 필요합니다.');
  }

  return withTx(async (conn) => {
    // 같은 요청이 다시 오면 (네트워크 재시도 등) 이전 결과를 그대로 돌려준다
    const [prev] = await conn.query<RowDataPacket[]>(
      'SELECT result_json FROM TB_STEP_SYNC WHERE request_id = ? AND user_id = ?',
      [req.requestId, userId],
    );
    if (prev[0]) {
      const summary = typeof prev[0].result_json === 'string' ? JSON.parse(prev[0].result_json) : prev[0].result_json;
      return { duplicated: true, summary, state: await view(conn, userId) };
    }

    const now = new Date();
    let steps: { raw: number; from: Date; to: Date } | null = null;
    if (req.steps !== undefined && req.steps !== null) {
      const from = new Date(req.from ?? '');
      const to = new Date(req.to ?? '');
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        throw new AppError(400, 'INVALID_TIME', 'from, to는 ISO 시각 문자열이어야 합니다.');
      }
      steps = { raw: Number(req.steps), from, to };
    }

    const summary = await settleLocked(conn, userId, now, steps);

    await conn.query(
      `INSERT INTO TB_STEP_SYNC (request_id, user_id, from_time, to_time, raw_steps, accepted_steps, reject_reason, result_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.requestId,
        userId,
        steps?.from ?? null,
        steps?.to ?? null,
        summary.rawSteps,
        summary.acceptedSteps,
        summary.rejectReasons.join(',') || null,
        JSON.stringify(summary),
      ],
    );
    return { duplicated: false, summary, state: await view(conn, userId) };
  });
}

// ---------------------------------------------------------------------------
// 절전 모드 (UC-06) / 동면 동물 깨우기 (UC-04 A1)
// ---------------------------------------------------------------------------

export async function setPowerSaving(userId: number, on: boolean): Promise<ArkView> {
  return withTx(async (conn) => {
    // 바꾸기 전까지의 소모는 이전 설정으로 먼저 정산
    await settleLocked(conn, userId, new Date(), null);
    await conn.query('UPDATE TB_ARK SET power_saving = ? WHERE user_id = ?', [on, userId]);
    return view(conn, userId);
  });
}

export async function wakeAnimal(userId: number, userAnimalId: number): Promise<ArkView> {
  return withTx(async (conn) => {
    const now = new Date();
    await settleLocked(conn, userId, now, null);
    const { ark, animals } = await loadUser(conn, userId, true);
    const animal = animals.find((a) => a.user_animal_id === userAnimalId);
    if (!animal) throw new AppError(404, 'ANIMAL_NOT_FOUND', '동물을 찾을 수 없습니다.');
    if (animal.state !== 'DORMANT') throw new AppError(409, 'NOT_DORMANT', '동면 중인 동물만 깨울 수 있습니다.');
    if (Number(ark.current_energy) < WAKE_COST) {
      throw new AppError(409, 'NOT_ENOUGH_ENERGY', `전력이 ${toWh(WAKE_COST)}Wh 이상 필요합니다.`);
    }
    const energy = Number(ark.current_energy) - WAKE_COST;
    const status = statusOf(energy, Number(ark.max_energy));
    await conn.query('UPDATE TB_ARK SET current_energy = ?, status = ?, blackout_since = ? WHERE user_id = ?', [
      energy,
      status,
      status === 'BLACKOUT' ? now : null,
      userId,
    ]);
    await conn.query(`UPDATE TB_USER_ANIMAL SET state = 'ACTIVE', state_changed_at = ? WHERE user_animal_id = ?`, [
      now,
      userAnimalId,
    ]);
    await conn.query(`INSERT INTO TB_ENERGY_LOG (user_id, type, amount, created_at) VALUES (?, 'WAKE', ?, ?)`, [
      userId,
      -WAKE_COST,
      now,
    ]);
    return view(conn, userId);
  });
}

// ---------------------------------------------------------------------------
// 시연용 (교수님 앞에서 실제로 걷거나 하루를 기다릴 수 없으므로)
// ---------------------------------------------------------------------------

/**
 * 걸음 추가: 1시간 이내에 걸은 것으로 처리.
 * 걸음 조회 시점(last_step_sync_at)은 바꾸지 않아, 실제 Health Connect 걸음도 그대로 반영된다.
 */
export async function debugAddSteps(userId: number, steps: number): Promise<SyncResponse> {
  if (!(steps > 0 && steps <= 100_000)) throw new AppError(400, 'INVALID_STEPS', 'steps는 1~100000 사이여야 합니다.');
  return withTx(async (conn) => {
    const now = new Date();
    const { user } = await loadUser(conn, userId, true);
    const at = user.last_step_sync_at;
    const summary = await settleLocked(conn, userId, now, { raw: steps, from: at, to: at });
    return { duplicated: false, summary, state: await view(conn, userId) };
  });
}

/**
 * 시간 경과: 마지막 정산 시각·방전 시작 시각·오늘 충전 기록을 과거로 당긴 뒤 정산한다.
 * (걸음 조회 시점은 그대로 두어 실제 Health Connect 걸음이 중복 반영되지 않게 함)
 */
export async function debugAdvance(userId: number, hours: number): Promise<SyncResponse> {
  if (!(hours > 0 && hours <= 24 * 7)) throw new AppError(400, 'INVALID_HOURS', 'hours는 1~168 사이여야 합니다.');
  return withTx(async (conn) => {
    await conn.query(
      'UPDATE TB_USER SET last_settled_at = DATE_SUB(last_settled_at, INTERVAL ? MINUTE) WHERE user_id = ?',
      [Math.round(hours * 60), userId],
    );
    await conn.query(
      'UPDATE TB_ARK SET blackout_since = DATE_SUB(blackout_since, INTERVAL ? MINUTE) WHERE user_id = ? AND blackout_since IS NOT NULL',
      [Math.round(hours * 60), userId],
    );
    await conn.query(
      'UPDATE TB_ENERGY_LOG SET created_at = DATE_SUB(created_at, INTERVAL ? MINUTE) WHERE user_id = ?',
      [Math.round(hours * 60), userId],
    );
    // 동물 상태 변경 시각도 함께 당긴다 (이번 방전 중 이탈 여부를 blackout_since와 비교하기 때문)
    await conn.query(
      'UPDATE TB_USER_ANIMAL SET state_changed_at = DATE_SUB(state_changed_at, INTERVAL ? MINUTE) WHERE user_id = ?',
      [Math.round(hours * 60), userId],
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
    const energy = Math.max(0, Math.min(Number(ark.max_energy), Math.round(wh * 100)));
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
    await conn.query('DELETE FROM TB_ENERGY_LOG WHERE user_id = ?', [userId]);
    await conn.query('DELETE FROM TB_STEP_SYNC WHERE user_id = ?', [userId]);
    await conn.query(
      `UPDATE TB_USER SET weather_type = 'CLEAR', total_steps = 0, last_settled_at = ?, last_step_sync_at = ?
        WHERE user_id = ?`,
      [now, now, userId],
    );
    await conn.query(
      `UPDATE TB_ARK SET current_energy = 12000, max_energy = ?, status = 'NORMAL', power_saving = FALSE, blackout_since = NULL
        WHERE user_id = ?`,
      [DEFAULT_MAX_ENERGY, userId],
    );
    await conn.query(`UPDATE TB_USER_ANIMAL SET state = 'ACTIVE', affinity = 0, state_changed_at = ? WHERE user_id = ?`, [
      now,
      userId,
    ]);
    return view(conn, userId);
  });
}
