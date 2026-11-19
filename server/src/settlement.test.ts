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
