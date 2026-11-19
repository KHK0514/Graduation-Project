/** 디자인 표준 문서의 색상 (발표자료와 동일) */
export const C = {
  bg: '#141915',
  panel: '#252B22',
  panel2: '#30382D',
  line: '#5C5F49',
  olive: '#73765A',
  amber: '#E9B44C',
  green: '#78BF83',
  red: '#C65A4B',
  text: '#E4E1CF',
  sub: '#B6B39B',
  dim: '#8C8E77',
  blue: '#79AAB8',
};

export const STATUS_META = {
  NORMAL: { label: '정상 가동', color: C.green, overlay: 0.35 },
  LOW_POWER: { label: '전력 부족', color: C.amber, overlay: 0.6 },
  BLACKOUT: { label: '정전', color: C.red, overlay: 0.88 },
} as const;

export const ANIMAL_STATE_META = {
  ACTIVE: { label: '활동 중', color: C.green },
  DORMANT: { label: '동면 중', color: C.blue },
  LEFT: { label: '방주를 떠남', color: C.dim },
} as const;

export const RARITY_LABEL: Record<string, string> = {
  COMMON: '일반',
  RARE: '희귀',
  LEGENDARY: '전설',
};

export const REJECT_LABEL: Record<string, string> = {
  HOURLY_CAP: '시간당 12,000보를 넘는 걸음은 인정되지 않았어요',
  DAILY_CAP: '오늘 걸음 충전 상한(150Wh)에 도달했어요',
  BATTERY_FULL: '배터리가 가득 차 일부 전력은 저장되지 않았어요',
  OVERLAP: '이미 정산한 구간이라 반영되지 않았어요',
  FUTURE_TIME: '기기 시각이 맞지 않아 반영되지 않았어요',
  INVALID_INPUT: '걸음 데이터가 올바르지 않아요',
};
