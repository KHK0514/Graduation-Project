/**
 * 방주 상태 5단계 (기획서 p.11 "회복 가능한 페널티 5단계", 팀 확정 Q2·Q10)
 *
 * | 단계     | 조건                  | 회복                 |
 * |----------|-----------------------|----------------------|
 * | NORMAL   | 30% 초과              | —                    |
 * | LOW      | 30% 이하              | 충전 즉시            |
 * | BLACKOUT | 0Wh                   | 충전 즉시            |
 * | DORMANT  | 방전 24시간~ (6시간마다 1마리) | 방주에 10Wh 충전 |
 * | ABANDON  | 방전 72시간~          | 다시 부화하면 복귀   |
 *
 * 방전 경과 시간은 서버 `ark.blackoutSince`로 계산한다. 값이 없으면 동물 상태(DORMANT·LEFT)로 판단한다.
 */
import { LOW_POWER_RATIO } from '@/components/hud/status';
import { palette } from '@/theme/tokens';

export type PowerStage = 'NORMAL' | 'LOW' | 'BLACKOUT' | 'DORMANT' | 'ABANDON';

export const DORMANT_AFTER_HOURS = 24;
export const ABANDON_AFTER_HOURS = 72;
/** 방주에 이만큼 충전되면 잠든 동물이 모두 깨어남 (Q10) */
export const WAKE_AT_WH = 10;

const HOUR = 3600_000;

export type StageInput = {
  wh: number;
  capacityWh: number;
  blackoutSince: string | null;
  animals: { status: 'ACTIVE' | 'DORMANT' | 'LEFT' }[];
};

export type StageInfo = {
  stage: PowerStage;
  /** 방전 경과 시간 (방전 중이 아니거나 알 수 없으면 null) */
  blackoutHours: number | null;
  /** 다음 단계(동면·이탈)까지 남은 시간, 올림 (알 수 없으면 null) */
  hoursToNext: number | null;
  dormantCount: number;
  leftCount: number;
};

export function arkStage(s: StageInput, now: number = Date.now()): StageInfo {
  const dormantCount = s.animals.filter((a) => a.status === 'DORMANT').length;
  const leftCount = s.animals.filter((a) => a.status === 'LEFT').length;
  const base = { dormantCount, leftCount };

  if (s.wh <= 0) {
    const since = s.blackoutSince ? Date.parse(s.blackoutSince) : NaN;
    const hours = Number.isFinite(since) ? Math.max(0, (now - since) / HOUR) : null;
    if (hours === null) {
      // 경과 시간을 모르면 동물 상태로 판단
      const stage = leftCount > 0 ? 'ABANDON' : dormantCount > 0 ? 'DORMANT' : 'BLACKOUT';
      return { ...base, stage, blackoutHours: null, hoursToNext: null };
    }
    if (hours >= ABANDON_AFTER_HOURS) return { ...base, stage: 'ABANDON', blackoutHours: hours, hoursToNext: null };
    if (hours >= DORMANT_AFTER_HOURS) {
      return { ...base, stage: 'DORMANT', blackoutHours: hours, hoursToNext: Math.ceil(ABANDON_AFTER_HOURS - hours) };
    }
    return { ...base, stage: 'BLACKOUT', blackoutHours: hours, hoursToNext: Math.ceil(DORMANT_AFTER_HOURS - hours) };
  }

  // 전력이 있어도 아직 깨어나지 못한 동물이 있으면 동면 단계로 보여 준다 (10Wh 미만이거나 서버 수정 5번 전)
  if (dormantCount > 0) return { ...base, stage: 'DORMANT', blackoutHours: null, hoursToNext: null };
  const stage = s.capacityWh > 0 && s.wh / s.capacityWh <= LOW_POWER_RATIO ? 'LOW' : 'NORMAL';
  return { ...base, stage, blackoutHours: null, hoursToNext: null };
}

type Tone = 'green' | 'amber' | 'red';

export const STAGE_TAG: Record<PowerStage, { label: string; tone: Tone; summary: string }> = {
  NORMAL: { label: '정상 가동', tone: 'green', summary: '안정' },
  LOW: { label: '전력 부족', tone: 'amber', summary: '부족' },
  BLACKOUT: { label: '방전', tone: 'red', summary: '방전' },
  DORMANT: { label: '동면', tone: 'red', summary: '동면' },
  ABANDON: { label: '이탈', tone: 'red', summary: '이탈' },
};

export const TONE_COLOR: Record<Tone, string> = { green: palette.green, amber: palette.amber, red: palette.red };

/** 상단 안내 한 줄 (정상이면 null) */
export function stageNotice(info: StageInfo): string | null {
  switch (info.stage) {
    case 'NORMAL':
      return null;
    case 'LOW':
      return '전력 부족 · 빛이 약해졌어요. 걸어서 충전해 주세요';
    case 'BLACKOUT':
      return `방전 · 조명이 꺼지고 부화가 멈췄어요${info.hoursToNext !== null ? ` · 동면까지 ${info.hoursToNext}시간` : ''}`;
    case 'DORMANT': {
      const count = info.dormantCount > 0 ? `${info.dormantCount}마리 잠듦 · ` : '';
      const left = info.hoursToNext !== null ? ` · 이탈까지 ${info.hoursToNext}시간` : '';
      return `동면 · ${count}${WAKE_AT_WH}Wh 충전되면 깨어나요${left}`;
    }
    case 'ABANDON':
      return `이탈 · ${info.leftCount > 0 ? `${info.leftCount}마리가 떠났어요. ` : ''}다시 부화하면 돌아와요`;
  }
}

/** 대피 모드 안내 (팀 확정 Q8: 소모 ×1.0, 걸음 보너스 ×1.5) */
export const EVACUATION_NOTICE = '대피 모드 · 기상 특보로 소모 ×1.0, 걸음 보너스 ×1.5';

/** 방주 장면을 어둡게 덮는 정도 (부족: 빛이 약해짐, 방전: 조명 꺼짐) */
export function sceneDim(wh: number, capacityWh: number): number {
  if (wh <= 0) return 0.55;
  if (capacityWh > 0 && wh / capacityWh <= LOW_POWER_RATIO) return 0.25;
  return 0;
}
