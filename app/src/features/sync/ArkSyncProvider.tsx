/**
 * 접속 시 정산 흐름 (UC-01) — 참고: docs/ark-demo/app/src/useArk.ts
 *   앱 실행 / 앱으로 돌아올 때
 *   → 마지막 걸음 동기화 시각 이후 걸음을 1시간 단위로 읽기
 *   → POST /api/sync (지금은 합계, 서버가 바뀌면 1시간 단위 그대로)
 *   → 결과를 게임 상태에 반영 → 정산 요약 표시
 * 걸음을 못 읽어도 시간 경과분 소모는 정산하고, 서버에 닿지 못하면 마지막 상태를 읽기 전용으로 둔다.
 */
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { api, ApiError, newRequestId, type ArkView, type SettleSummary, type SyncBody, type SyncResponse } from '@/api';
import { STEP_BACKFILL_MAX_MS, SUMMARY_MIN_HOURS } from '@/config';
import { getStepMode, readSince, readToday, restoreMockSteps, type StepRead } from '@/features/steps/stepReader';
import { useGame } from '@/store/game';

import { mapArkView } from './mapArkView';
import { buildSyncBody } from './syncBody';

/** 앱으로 돌아올 때 너무 자주 정산하지 않도록 */
const RESYNC_MIN_MS = 60_000;

type Actions = {
  syncNow: (opts?: { forceSummary?: boolean }) => Promise<void>;
  setPowerSaving: (on: boolean) => Promise<boolean>;
  wake: (serverAnimalId: number) => Promise<boolean>;
  /** 수동 발전 1회. 성공하면 충전된 Wh, 실패하면 null */
  crank: () => Promise<number | null>;
  /** 정산 없이 현재 상태만 다시 읽기 (GET /api/ark) */
  refresh: () => Promise<boolean>;
};

const Ctx = createContext<Actions | null>(null);

export function useArkActions(): Actions {
  const c = useContext(Ctx);
  if (!c) throw new Error('useArkActions must be used inside ArkSyncProvider');
  return c;
}

function worthShowing(s: SettleSummary, force?: boolean) {
  return force || s.elapsedHours >= SUMMARY_MIN_HOURS || s.acceptedSteps > 0 || s.animalChanges.length > 0;
}

export function ArkSyncProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useGame();
  const regionRef = useRef(state.region.code);
  regionRef.current = state.region.code;

  const lastView = useRef<ArkView | null>(null);
  /** 응답을 못 받은 요청 — 다음 시도에 같은 requestId·본문으로 다시 보낸다 */
  const pending = useRef<{ body: SyncBody; read: StepRead } | null>(null);
  const running = useRef(false);
  const lastRun = useRef(0);

  const applyView = useCallback(
    (view: ArkView, extra: { summary?: SettleSummary | null; todaySteps?: number | null; stepFail?: StepRead } = {}) => {
      lastView.current = view;
      dispatch({
        type: 'applyArk',
        patch: mapArkView(view),
        summary: extra.summary,
        todaySteps: extra.todaySteps,
        stepFail: extra.stepFail ? (extra.stepFail.ok ? null : extra.stepFail.reason) : undefined,
        synced: true,
      });
    },
    [dispatch],
  );

  const fail = useCallback(
    (e: unknown) => {
      const err = e instanceof ApiError ? e : new ApiError('ERROR', String(e));
      dispatch({ type: 'syncFailed', offline: err.isNetwork, message: err.message });
    },
    [dispatch],
  );

  const syncNow = useCallback<Actions['syncNow']>(
    async (opts = {}) => {
      if (running.current) return;
      running.current = true;
      lastRun.current = Date.now();
      dispatch({ type: 'syncStart' });
      try {
        let job = pending.current;
        if (!job) {
          const current = lastView.current ?? (await api.getArk());
          const now = Date.now();
          const from = new Date(Math.max(Date.parse(current.user.lastStepSyncAt), now - STEP_BACKFILL_MAX_MS));
          const read = await readSince(from, new Date(now));
          job = { read, body: buildSyncBody(newRequestId(), read, regionRef.current) };
          pending.current = job;
        }

        let res: SyncResponse;
        try {
          res = await api.sync(job.body);
        } catch (e) {
          // 서버가 거부한 요청(4xx)은 다시 보내도 같으므로 버린다. 네트워크 실패만 재전송 대상.
          if (!(e instanceof ApiError && e.isNetwork)) {
            if (getStepMode() === 'mock' && job.read.ok) restoreMockSteps(job.read.hours);
            pending.current = null;
          }
          throw e;
        }
        pending.current = null;

        const today = await readToday();
        applyView(res.state, {
          summary: worthShowing(res.summary, opts.forceSummary) ? res.summary : undefined,
          todaySteps: today,
          stepFail: job.read,
        });
        if (worthShowing(res.summary, opts.forceSummary)) router.push('/summary');
      } catch (e) {
        fail(e);
      } finally {
        running.current = false;
      }
    },
    [applyView, dispatch, fail],
  );

  const runView = useCallback(
    async (fn: () => Promise<ArkView>) => {
      try {
        applyView(await fn());
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    [applyView, fail],
  );

  // 로그인·첫 설정을 마친 뒤: 앱 실행 시 + 앱으로 돌아올 때
  const ready = state.session.loggedIn && state.onboarded;
  useEffect(() => {
    if (!ready) {
      lastView.current = null;
      pending.current = null;
      return;
    }
    syncNow();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastRun.current > RESYNC_MIN_MS) syncNow();
    });
    return () => sub.remove();
  }, [ready, syncNow]);

  const value = useMemo<Actions>(
    () => ({
      syncNow,
      setPowerSaving: (on) => runView(() => api.setPowerSaving(on)),
      wake: (id) => runView(() => api.wake(id)),
      refresh: () => runView(() => api.getArk()),
      crank: async () => {
        try {
          const res = await api.crank(newRequestId());
          applyView(res.state);
          return res.chargedWh;
        } catch (e) {
          fail(e);
          return null;
        }
      },
    }),
    [applyView, fail, runView, syncNow],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
