/**
 * 방주 상태와 정산 흐름 (UC-01)
 *  앱 실행·앱으로 돌아올 때 → 마지막 걸음 조회 시점 이후 걸음 읽기 → 서버 정산 → 화면 갱신
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError, ArkView, SettleSummary, SyncResponse, api, newRequestId } from './api';
import { SUMMARY_MIN_HOURS } from './config';
import * as steps from './stepService';

export type StepNotice = null | { reason: steps.StepFailReason; message: string };

export function useArk() {
  const [view, setView] = useState<ArkView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<SettleSummary | null>(null);
  const [stepNotice, setStepNotice] = useState<StepNotice>(null);
  const viewRef = useRef<ArkView | null>(null);
  const syncing = useRef(false);

  const apply = useCallback((v: ArkView) => {
    viewRef.current = v;
    setView(v);
    setError(null);
  }, []);

  const showSummaryIfNeeded = useCallback((r: SyncResponse, force = false) => {
    const s = r.summary;
    if (force || s.elapsedHours >= SUMMARY_MIN_HOURS || s.acceptedSteps > 0 || s.animalChanges.length > 0) {
      setSummary(s);
    }
  }, []);

  /** 정산: 걸음 읽기 실패해도 시간 경과분은 정산한다 (UC-01 A1) */
  const syncNow = useCallback(
    async (opts: { forceSummary?: boolean } = {}) => {
      if (syncing.current) return;
      syncing.current = true;
      setBusy(true);
      let mockSent = 0;
      try {
        const current = viewRef.current ?? (await api.getArk());
        const from = new Date(current.user.lastStepSyncAt);
        const to = new Date();
        const read = await steps.getSteps(from, to);

        const body: Parameters<typeof api.sync>[0] = { requestId: newRequestId() };
        if (read.ok) {
          Object.assign(body, { steps: read.steps, from: from.toISOString(), to: to.toISOString() });
          if (steps.getMode() === 'mock') mockSent = read.steps;
          setStepNotice(null);
        } else {
          setStepNotice({ reason: read.reason, message: read.message });
        }

        const r = await api.sync(body);
        apply(r.state);
        showSummaryIfNeeded(r, opts.forceSummary);
      } catch (e) {
        if (mockSent > 0) steps.addMockSteps(mockSent); // 실패하면 가짜 걸음을 되돌려 둔다
        setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        syncing.current = false;
        setBusy(false);
      }
    },
    [apply, showSummaryIfNeeded],
  );

  /** 서버 호출 공통 처리 */
  const run = useCallback(
    async (fn: () => Promise<ArkView | SyncResponse>, opts: { summary?: boolean } = {}) => {
      setBusy(true);
      try {
        const r = await fn();
        if ('summary' in r) {
          apply(r.state);
          if (opts.summary) showSummaryIfNeeded(r, true);
        } else {
          apply(r);
        }
        return true;
      } catch (e) {
        setError(e instanceof ApiError ? e.message : String(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [apply, showSummaryIfNeeded],
  );

  // 앱 실행 시, 그리고 다른 앱에 갔다가 돌아올 때 정산
  useEffect(() => {
    (async () => {
      if (steps.getMode() === 'health-connect' && (await steps.checkAvailability()) === 'AVAILABLE') {
        if (!(await steps.hasPermission())) await steps.requestPermission();
      }
      await syncNow();
    })();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNow();
    });
    return () => sub.remove();
  }, [syncNow]);

  return {
    view,
    busy,
    error,
    summary,
    stepNotice,
    closeSummary: () => setSummary(null),
    syncNow,
    togglePowerSaving: (on: boolean) => run(() => api.setPowerSaving(on)),
    wake: (id: number) => run(() => api.wake(id)),
    requestStepPermission: async () => {
      if (await steps.requestPermission()) await syncNow();
    },
    debug: {
      /** 가짜 모드면 '폰에서 걸은 것처럼' 정식 정산 경로로, 실제 모드면 서버 시연 API로 */
      addSteps: async (n: number) => {
        if (steps.getMode() === 'mock') {
          steps.addMockSteps(n);
          await syncNow({ forceSummary: true });
        } else {
          await run(() => api.debug.addSteps(n), { summary: true });
        }
      },
      advance: (hours: number) => run(() => api.debug.advance(hours), { summary: true }),
      energy: (wh: number) => run(() => api.debug.energy(wh)),
      weather: (t: Parameters<typeof api.debug.weather>[0]) => run(() => api.debug.weather(t)),
      reset: () => run(() => api.debug.reset()),
    },
  };
}
