/**
 * 디자인 토큰 — Figma `졸작` 파일에서 추출 (Figma Variables 미정의 → 노드 값에서 직접 추출)
 * 출처: 01 방주 제어실(13:178), 금속 UI 컴포넌트(13:152~13:168, 23:456, 23:508),
 *       상태 표시 색상 기준(16:186, 16:168)
 */

export const palette = {
  // 바탕
  void: '#090D0B', // 화면 바탕, 상태 막대 바탕
  frameBorder: '#69705B',

  // 의미 색 (상태 색상 기준 16:186)
  green: '#81B97D', // 정상·완료·생명
  amber: '#E5B252', // 중요한 행동·주의·기본 강조
  red: '#C65A4B', // 오류·경보·방전
  gray: '#858D7C', // 미연결·확인 중

  // 날씨 (16:186)
  weatherClear: '#82A9AA',
  weatherCloudy: '#99A5A0',
  weatherRain: '#6F9EBC',
  weatherSnow: '#BED5D0',
  weatherHeat: '#D49755',

  // 글자
  textMuted: '#A3AA96', // 라벨·설명
  textStatusBar: '#868D7D',
  textOnSecondary: '#E5E0CB',
  textOnPrimary: '#FFF0C9',
  textBubble: '#20291B',
  bubble: '#D5D3B8',
  tagBg: '#10170F',
} as const;

/** 금속 질감 그라데이션(위 → 아래)과 테두리 */
export const metal = {
  primary: { from: '#A67F35', to: '#57441F', border: '#E5B252', text: palette.textOnPrimary }, // 13:152 주요 조작
  secondary: { from: '#383F30', to: '#1B231A', border: '#59604A', text: palette.textOnSecondary }, // 13:156 보조 조작
  tab: { from: '#242B20', to: '#12180F', border: '#3B4533', text: palette.textMuted }, // 13:160 하단 메뉴
  tabActive: { from: '#465237', to: '#202C1C', border: '#8B9C60', text: palette.amber }, // 13:164 하단 선택 메뉴
  titleBar: { from: '#32382B', to: '#151B14', border: '#59604A', text: palette.amber }, // 13:238 제목 패널
  panel: { from: '#1C2318', to: '#0D130D', border: '#414B35' }, // 13:248 전용 조작 패널
  settingsButton: { bg: '#20281B' }, // 23:456 설정 열기
} as const;

/** 상단 계기판 (13:182 / 16:168) */
export const gauge = {
  bg: '#141B12',
  border: '#515C40',
  barBg: palette.void,
  segmentOff: '#26301F',
  segments: 13,
} as const;

/** 패널 안 구획 게이지 (13:805) */
export const panelGauge = {
  border: '#59604A',
  segmentOff: '#252E21',
  segments: 20,
} as const;

/** 켜기·끄기 스위치 (23:508) */
export const toggle = {
  trackOn: '#3E6037',
  trackOff: '#333C2D',
  labelOn: '#D2E7BB',
  labelOff: '#B7BBA8',
} as const;

export const homeIndicator = '#525A49';

export const space = {
  screenX: 12, // 화면 좌우 여백
  gap: 6, // 계기판 사이
  tabGap: 10,
  panelPad: 12,
  panelGap: 8,
} as const;

export const radius = {
  frame: 18,
  button: 4,
  gauge: 3,
  tag: 3,
  toggle: 13,
} as const;

export const size = {
  button: 48,
  titleBar: 44,
  gaugeCard: { w: 118, h: 56 },
  tab: 48,
  settingsButton: 44,
  tag: 28,
  hotspot: 42,
} as const;

export const font = {
  regular: 'NotoSansKR_400Regular',
  bold: 'NotoSansKR_700Bold',
} as const;

export const type = {
  gaugeLabel: { fontFamily: font.regular, fontSize: 9, lineHeight: 13 },
  gaugeValue: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
  title: { fontFamily: font.bold, fontSize: 19, lineHeight: 27 },
  panelLabel: { fontFamily: font.regular, fontSize: 11, lineHeight: 15 },
  panelHeading: { fontFamily: font.bold, fontSize: 18, lineHeight: 25 },
  panelBody: { fontFamily: font.regular, fontSize: 12, lineHeight: 17 },
  cardTitle: { fontFamily: font.bold, fontSize: 12, lineHeight: 17 },
  cardRow: { fontFamily: font.regular, fontSize: 12, lineHeight: 17 },
  button: { fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  tag: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
  bubble: { fontFamily: font.bold, fontSize: 12, lineHeight: 17 },
  toggle: { fontFamily: font.bold, fontSize: 9, lineHeight: 13 },
  body: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
} as const;
