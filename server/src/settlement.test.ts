/**
 * 정산 엔진 단위 테스트 — `npm test`
 * DB 없이 규칙(설계 보고서 2.4절)이 그대로 동작하는지 확인한다.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, SettleInput } from './settlement.js';

const H = 60 * 60 * 1000;
const T0 = new Date('2026-11-16T03:00:00Z'); // 월요일 12:00 KST

function base(over: Partial<SettleInput> = {}): SettleInput {
  return {
    now: new Date(T0.getTime() + H),
    lastSettledAt: T0,
    lastStepSyncAt: T0,
    ark: { energy: 10000, maxEnergy: 20000, status: 'NORMAL', powerSaving: false, blackoutSince: null },
    weather: 'CLEAR',
    steps: null,
    chargedTodayUnits: 0,
    animals: [
      { id: 1, name: '수달', state: 'ACTIVE' },
      { id: 2, name: '산양', state: 'ACTIVE' },
    ],
    ...over,
  };
}

test('1시간 경과 시 1Wh 소모', () => {
  const r = settle(base());
  assert.equal(r.consumedUnits, 100);
  assert.equal(r.ark.energy, 9900);
  assert.equal(r.ark.status, 'NORMAL');
});

test('100보 = 1Wh 충전', () => {
  const r = settle(base({ now: T0, steps: { raw: 1000, from: T0, to: T0 } }));
  assert.equal(r.chargedUnits, 1000);
  assert.equal(r.ark.energy, 11000);
});

test('비 오는 날: 소모 1.3배, 걸음 보너스 1.2배', () => {
  const r = settle(base({ weather: 'RAIN', steps: { raw: 1000, from: T0, to: new Date(T0.getTime() + H) } }));
  assert.equal(r.consumedUnits, 130);
  assert.equal(r.chargedUnits, 1200);
});

test('기상 경보(대피 모드): 소모는 기본값', () => {
  const r = settle(base({ weather: 'ALERT' }));
  assert.equal(r.consumedUnits, 100);
});

test('절전 모드: 유지비 절반', () => {
  const ark = { energy: 10000, maxEnergy: 20000, status: 'NORMAL' as const, powerSaving: true, blackoutSince: null };
  const r = settle(base({ ark, now: new Date(T0.getTime() + 10 * H) }));
  assert.equal(r.consumedUnits, 500);
});

test('잔여 30% 이하 → LOW_POWER', () => {
  const r = settle(base({ now: new Date(T0.getTime() + 41 * H) })); // 100Wh - 41Wh = 59Wh (29.5%)
  assert.equal(r.ark.status, 'LOW_POWER');
});

test('구간 도중 방전 → 방전 시작 시각을 정확히 기록', () => {
  const ark = { energy: 500, maxEnergy: 20000, status: 'LOW_POWER' as const, powerSaving: false, blackoutSince: null };
  const r = settle(base({ ark, now: new Date(T0.getTime() + 10 * H) }));
  assert.equal(r.ark.energy, 0);
  assert.equal(r.ark.status, 'BLACKOUT');
  assert.equal(r.ark.blackoutSince?.getTime(), T0.getTime() + 5 * H);
});

test('방전 24시간 지속 → 동물 1마리 동면', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const r = settle(base({ ark, now: new Date(T0.getTime() + 25 * H) }));
  assert.deepEqual(r.summary.animalChanges.map((c) => [c.name, c.to]), [['수달', 'DORMANT']]);
});

test('방전 48시간 → 2마리째 동면 (이미 동면 중인 동물은 다시 세지 않음)', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const r = settle(
    base({
      ark,
      lastSettledAt: new Date(T0.getTime() + 25 * H),
      now: new Date(T0.getTime() + 49 * H),
      animals: [
        { id: 1, name: '수달', state: 'DORMANT' },
        { id: 2, name: '산양', state: 'ACTIVE' },
      ],
    }),
  );
  assert.deepEqual(r.summary.animalChanges.map((c) => [c.name, c.to]), [['산양', 'DORMANT']]);
});

test('방전 72시간 → 동면 동물이 방주를 떠남', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const r = settle(base({ ark, now: new Date(T0.getTime() + 73 * H) }));
  assert.deepEqual(
    r.summary.animalChanges.map((c) => [c.name, c.to]),
    [
      ['수달', 'LEFT'],
      ['산양', 'LEFT'],
    ],
  );
});

test('방전 중 걸으면 즉시 회복 (단, 그동안의 동면은 유지)', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const now = new Date(T0.getTime() + 30 * H);
  const r = settle(base({ ark, now, lastSettledAt: now, lastStepSyncAt: now, steps: { raw: 5000, from: now, to: now } }));
  assert.equal(r.ark.status, 'LOW_POWER'); // 5,000보 = 50Wh = 25%
  assert.equal(r.ark.blackoutSince, null);
  assert.equal(r.summary.animalChanges.length, 1);
});

test('시간당 12,000보 초과분은 무효', () => {
  const r = settle(base({ now: T0, steps: { raw: 50000, from: T0, to: T0 } }));
  assert.equal(r.acceptedSteps, 12000);
  assert.ok(r.summary.rejectReasons.includes('HOURLY_CAP'));
});

test('일일 걸음 전력 상한 150Wh', () => {
  const r = settle(
    base({ now: T0, chargedTodayUnits: 14500, steps: { raw: 2000, from: T0, to: T0 } }),
  );
  assert.equal(r.chargedUnits, 500);
  assert.ok(r.summary.rejectReasons.includes('DAILY_CAP'));
});

test('배터리 최대 200Wh 초과분은 버림', () => {
  const ark = { energy: 19500, maxEnergy: 20000, status: 'NORMAL' as const, powerSaving: false, blackoutSince: null };
  const r = settle(base({ ark, now: T0, steps: { raw: 2000, from: T0, to: T0 } }));
  assert.equal(r.ark.energy, 20000);
  assert.ok(r.summary.rejectReasons.includes('BATTERY_FULL'));
});

// ---------------------------------------------------------------------------
// 회귀 테스트: 정산 빈도에 따라 결과가 달라지면 안 된다 (REQ-N-02)
// ---------------------------------------------------------------------------

/** 여러 번 접속한 것처럼 정산을 이어서 실행한다. 서비스 계층과 같은 방식으로 다음 입력을 만든다. */
function settleAt(hours: number[], init: Partial<SettleInput> = {}) {
  let input = base(init);
  let consumed = 0;
  for (const h of hours) {
    const now = new Date(T0.getTime() + h * H);
    const r = settle({ ...input, now });
    consumed += r.consumedUnits;
    const animals = input.animals.map((a) => {
      const c = r.summary.animalChanges.find((x) => x.id === a.id);
      return c ? { ...a, state: c.to, stateChangedAt: now } : a;
    });
    input = { ...input, ark: r.ark, lastSettledAt: r.settledUntil, animals };
  }
  return { consumed, ark: input.ark, animals: input.animals };
}

test('10초마다 정산해도 1시간에 정확히 1Wh 소모 (반올림으로 소모가 사라지지 않음)', () => {
  const checkpoints = Array.from({ length: 360 }, (_, i) => ((i + 1) * 10) / 3600);
  const { consumed } = settleAt(checkpoints);
  assert.equal(consumed, 100);
});

test('1unit이 안 되는 짧은 경과 시간은 다음 정산으로 이월', () => {
  const now = new Date(T0.getTime() + 20_000); // 20초 = 0.56unit
  const r = settle(base({ now }));
  assert.equal(r.consumedUnits, 0);
  assert.equal(r.settledUntil.getTime(), T0.getTime()); // 20초는 아직 정산하지 않은 것으로 남김
});

test('구간 도중 방전되면 정산 시점까지 모두 정산한 것으로 처리', () => {
  const ark = { energy: 500, maxEnergy: 20000, status: 'LOW_POWER' as const, powerSaving: false, blackoutSince: null };
  const now = new Date(T0.getTime() + 10 * H);
  const r = settle(base({ ark, now }));
  assert.equal(r.settledUntil.getTime(), now.getTime());
});

test('방전 72시간 이후 이탈 수는 접속 횟수와 무관', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const animals = [1, 2, 3, 4, 5].map((id) => ({ id, name: `동물${id}`, state: 'ACTIVE' as const }));
  const once = settleAt([74], { ark, animals });
  const twice = settleAt([73, 74], { ark, animals });
  const states = (r: typeof once) => r.animals.map((a) => a.state);
  assert.deepEqual(states(once), ['LEFT', 'LEFT', 'LEFT', 'ACTIVE', 'ACTIVE']);
  assert.deepEqual(states(twice), states(once));
});

test('방전 96시간: 4번째 동물이 동면 후 바로 떠남, 5번째는 남음 (24시간마다 1마리)', () => {
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince: T0 };
  const animals = [1, 2, 3, 4, 5].map((id) => ({ id, name: `동물${id}`, state: 'ACTIVE' as const }));
  const once = settleAt([97], { ark, animals });
  const often = settleAt([73, 80, 90, 97], { ark, animals });
  const states = (r: typeof once) => r.animals.map((a) => a.state);
  assert.deepEqual(states(once), ['LEFT', 'LEFT', 'LEFT', 'LEFT', 'ACTIVE']);
  assert.deepEqual(states(often), states(once));
});

test('이전 방전 때 떠난 동물은 이번 방전의 동면 수에 세지 않음', () => {
  const blackoutSince = new Date(T0.getTime() + 100 * H);
  const ark = { energy: 0, maxEnergy: 20000, status: 'BLACKOUT' as const, powerSaving: false, blackoutSince };
  const r = settle(
    base({
      ark,
      lastSettledAt: blackoutSince,
      now: new Date(blackoutSince.getTime() + 25 * H),
      animals: [
        { id: 1, name: '수달', state: 'LEFT', stateChangedAt: T0 }, // 지난 방전 때 떠남
        { id: 2, name: '산양', state: 'ACTIVE' },
      ],
    }),
  );
  assert.deepEqual(r.summary.animalChanges.map((c) => [c.name, c.to]), [['산양', 'DORMANT']]);
});

test('이미 정산한 구간과 겹치는 걸음은 거부', () => {
  const r = settle(
    base({
      lastStepSyncAt: new Date(T0.getTime() + H),
      now: new Date(T0.getTime() + 2 * H),
      steps: { raw: 3000, from: T0, to: new Date(T0.getTime() + 2 * H) },
    }),
  );
  assert.equal(r.chargedUnits, 0);
  assert.ok(r.summary.rejectReasons.includes('OVERLAP'));
});

test('회귀: 마지막 동기화 30초 전부터의 구간도 겹침으로 거부 (데모의 60초 여유 버그)', () => {
  const last = new Date(T0.getTime() + H);
  const r = settle(
    base({
      lastStepSyncAt: last,
      now: new Date(last.getTime() + 60_000),
      steps: { raw: 500, from: new Date(last.getTime() - 30_000), to: new Date(last.getTime() + 60_000) },
    }),
  );
  assert.equal(r.chargedUnits, 0);
  assert.ok(r.summary.rejectReasons.includes('OVERLAP'));
  assert.equal(r.lastStepSyncAt.getTime(), last.getTime());
});

test('마지막 동기화 시각에서 정확히 이어지는 구간은 인정', () => {
  const last = new Date(T0.getTime() + H);
  const r = settle(
    base({
      lastStepSyncAt: last,
      now: new Date(last.getTime() + 60_000),
      steps: { raw: 500, from: last, to: new Date(last.getTime() + 60_000) },
    }),
  );
  assert.equal(r.chargedUnits, 500);
  assert.deepEqual(r.summary.rejectReasons, []);
});

test('시계 오차: to가 서버 시각보다 60초 이내로 앞서면 인정, 넘으면 거부', () => {
  const now = new Date(T0.getTime() + H);
  const ok = settle(base({ now, steps: { raw: 100, from: T0, to: new Date(now.getTime() + 30_000) } }));
  assert.equal(ok.chargedUnits, 100);
  const ng = settle(base({ now, steps: { raw: 100, from: T0, to: new Date(now.getTime() + 120_000) } }));
  assert.ok(ng.summary.rejectReasons.includes('FUTURE_TIME'));
});
