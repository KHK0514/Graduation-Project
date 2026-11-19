/**
 * 서버 주소.
 *  - 실제 폰으로 테스트할 때는 'localhost'가 아니라 노트북의 IP를 써야 합니다.
 *    (폰과 노트북이 같은 와이파이, 예: http://192.168.0.12:4000)
 *  - .env 파일에 EXPO_PUBLIC_API_URL=... 로 넣으면 코드 수정 없이 바꿀 수 있습니다.
 *  - 안드로이드 에뮬레이터에서 노트북 서버에 접속할 때는 http://10.0.2.2:4000
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';

/**
 * 걸음 수 모드
 *  - 'health-connect': 실제 Health Connect에서 읽기
 *  - 'mock': 가짜 걸음 (에뮬레이터 개발, 시연 대비용). 시연 패널에서도 바꿀 수 있습니다.
 */
export const DEFAULT_STEP_MODE: 'health-connect' | 'mock' =
  process.env.EXPO_PUBLIC_STEP_MODE === 'mock' ? 'mock' : 'health-connect';

/** 마지막 정산 후 이 시간(시간 단위) 이상 지났을 때만 정산 요약 팝업 표시 (UC-01 A3) */
export const SUMMARY_MIN_HOURS = 1;
