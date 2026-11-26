/**
 * API 입구 테스트 — DB 없이 앱만 띄워서, 잘못된 요청이 서비스(DB)까지 가기 전에 걸러지는지 확인한다.
 * 여기 있는 요청은 모두 검증 단계에서 끝나므로 MySQL이 꺼져 있어도 통과해야 한다.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from './app.js';
import { pool } from './db.js';

function start(enableDebugApi: boolean): Promise<{ server: Server; base: string }> {
  return new Promise((resolve) => {
    const server = createApp({ enableDebugApi, logRequests: false }).listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, base: `http://127.0.0.1:${port}/api` });
    });
  });
}

async function post(base: string, path: string, body: unknown, raw = false) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as { code: string; message: string } };
}

describe('디버그 API 끔 (기본값)', () => {
  let server: Server;
  let base: string;
  before(async () => ({ server, base } = await start(false)));
  after(async () => {
    server.close();
    await pool.end();
  });

  test('형식이 깨진 JSON → 400 INVALID_JSON', async () => {
    const r = await post(base, '/sync', '{"requestId": ', true);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'INVALID_JSON');
  });

  test('/sync: requestId 없음 → 400 INVALID_REQUEST', async () => {
    const r = await post(base, '/sync', {});
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'INVALID_REQUEST');
    assert.match(r.body.message, /requestId/);
  });

  test('/sync: steps가 음수·소수·문자열이면 400', async () => {
    const t = { from: '2026-11-26T00:00:00.000Z', to: '2026-11-26T01:00:00.000Z' };
    for (const steps of [-1, 1.5, '100']) {
      const r = await post(base, '/sync', { requestId: 'a1', steps, ...t });
      assert.equal(r.status, 400, `steps=${JSON.stringify(steps)}`);
    }
  });

  test('/sync: steps가 있는데 from·to가 없으면 400', async () => {
    const r = await post(base, '/sync', { requestId: 'a1', steps: 100 });
    assert.equal(r.status, 400);
    assert.match(r.body.message, /from/);
  });

  test('/sync: from이 ISO 시각이 아니면 400', async () => {
    const r = await post(base, '/sync', { requestId: 'a1', steps: 100, from: '어제', to: '2026-11-26T01:00:00Z' });
    assert.equal(r.status, 400);
  });

  test('/ark/power-saving: on이 문자열 "false"면 400 (데모는 켜짐으로 처리했음)', async () => {
    const r = await post(base, '/ark/power-saving', { on: 'false' });
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'INVALID_REQUEST');
  });

  test('/animals/:id/wake: id가 숫자가 아니면 400', async () => {
    const r = await post(base, '/animals/abc/wake', {});
    assert.equal(r.status, 400);
  });

  test('X-User-Id가 숫자가 아니면 400', async () => {
    const res = await fetch(base + '/ark', { headers: { 'X-User-Id': 'abc' } });
    assert.equal(res.status, 400);
  });

  test('디버그 API는 등록되지 않음 → 404', async () => {
    const r = await post(base, '/debug/reset', {});
    assert.equal(r.status, 404);
    assert.equal(r.body.code, 'NOT_FOUND');
  });

  test('/rules: rules.ts 값으로 응답', async () => {
    const res = await fetch(base + '/rules');
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.stepsPerWh, 100);
    assert.equal(body.maxWh, 200);
    assert.equal(body.consumeWhPerHour, 1);
    assert.equal(body.dailyStepCapWh, 150);
    assert.equal(body.wakeCostWh, 10);
  });
});

describe('디버그 API 켬', () => {
  let server: Server;
  let base: string;
  before(async () => ({ server, base } = await start(true)));
  after(() => server.close());

  test('/debug/weather: 없는 날씨 → 400', async () => {
    const r = await post(base, '/debug/weather', { type: 'TORNADO' });
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'INVALID_REQUEST');
  });

  test('/debug/advance: 168시간 초과 → 400', async () => {
    const r = await post(base, '/debug/advance', { hours: 200 });
    assert.equal(r.status, 400);
  });
});
