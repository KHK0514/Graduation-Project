/**
 * 방주 서비스: DB와 정산 엔진을 연결한다.
 * 정산 규칙 자체는 settlement.ts 에만 있고, 여기서는 읽기·쓰기와 트랜잭션만 담당한다.
 * 입력 값의 형식·범위 검증은 라우터(middleware/validate.ts)에서 끝난 상태로 들어온다.
 */
import type { RowDataPacket } from 'mysql2/promise';
import { Conn, pool, withTx } from '../db.js';
import { AppError } from '../errors.js';
import { AnimalState, ArkStatus, WAKE_COST, WEATHER_TABLE, WeatherType, startOfTodayKst, toWh } from '../rules.js';
import { SettleSummary, StepInput, settle, statusOf } from '../settlement.js';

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

export async function loadUser(conn: Conn, userId: number, lock = false) {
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

export async function view(conn: Conn, userId: number): Promise<ArkView> {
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
  steps: StepInput | null;
}

export interface SyncResponse {
  duplicated: boolean;
  summary: SettleSummary;
  state: ArkView;
}

/** 이미 잠긴 상태에서 정산 한 번 수행. 상태를 바꾸는 다른 API와 디버그 API도 재사용한다. */
export async function settleLocked(
  conn: Conn,
  userId: number,
  now: Date,
  steps: StepInput | null,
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
  return withTx(async (conn) => {
    // 사용자 행을 먼저 잠근 뒤 중복 요청을 확인한다.
    // 데모는 잠그기 전에 확인해서, 같은 requestId가 동시에 두 번 오면 두 번째가 이전 결과 대신 500을 받았다.
    await loadUser(conn, userId, true);

    // 같은 요청이 다시 오면 (네트워크 재시도 등) 이전 결과를 그대로 돌려준다
    const [prev] = await conn.query<RowDataPacket[]>(
      'SELECT result_json FROM TB_STEP_SYNC WHERE user_id = ? AND request_id = ?',
      [userId, req.requestId],
    );
    if (prev[0]) {
      const summary = typeof prev[0].result_json === 'string' ? JSON.parse(prev[0].result_json) : prev[0].result_json;
      return { duplicated: true, summary, state: await view(conn, userId) };
    }

    const now = new Date(); // 정산 기준은 항상 서버 시각 (REQ-N-02)
    const summary = await settleLocked(conn, userId, now, req.steps);

    await conn.query(
      `INSERT INTO TB_STEP_SYNC (user_id, request_id, from_time, to_time, raw_steps, accepted_steps, reject_reason, result_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        req.requestId,
        req.steps?.from ?? null,
        req.steps?.to ?? null,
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
