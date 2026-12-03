/** 날씨 지역: 시/도 17개 (Q16 확정). 코드는 행정표준 시도 코드 앞 2자리 */
export type Region = { code: string; name: string; short: string };

export const REGIONS: Region[] = [
  { code: '11', name: '서울특별시', short: '서울' },
  { code: '26', name: '부산광역시', short: '부산' },
  { code: '27', name: '대구광역시', short: '대구' },
  { code: '28', name: '인천광역시', short: '인천' },
  { code: '29', name: '광주광역시', short: '광주' },
  { code: '30', name: '대전광역시', short: '대전' },
  { code: '31', name: '울산광역시', short: '울산' },
  { code: '36', name: '세종특별자치시', short: '세종' },
  { code: '41', name: '경기도', short: '경기' },
  { code: '51', name: '강원특별자치도', short: '강원' },
  { code: '43', name: '충청북도', short: '충북' },
  { code: '44', name: '충청남도', short: '충남' },
  { code: '52', name: '전북특별자치도', short: '전북' },
  { code: '46', name: '전라남도', short: '전남' },
  { code: '47', name: '경상북도', short: '경북' },
  { code: '48', name: '경상남도', short: '경남' },
  { code: '50', name: '제주특별자치도', short: '제주' },
];

export function findRegion(code: string | null | undefined): Region | undefined {
  return REGIONS.find((r) => r.code === code);
}

/**
 * 역지오코딩 결과의 시/도 이름 → 지역 코드. 좌표는 여기까지 오지 않는다.
 * "서울특별시", "Seoul", "경기도" 등 다양한 표기를 느슨하게 맞춘다.
 */
const EN: Record<string, string> = {
  seoul: '11', busan: '26', daegu: '27', incheon: '28', gwangju: '29', daejeon: '30', ulsan: '31',
  sejong: '36', gyeonggi: '41', gangwon: '51', 'north chungcheong': '43', chungcheongbuk: '43',
  'south chungcheong': '44', chungcheongnam: '44', 'north jeolla': '52', jeollabuk: '52', jeonbuk: '52',
  'south jeolla': '46', jeollanam: '46', 'north gyeongsang': '47', gyeongsangbuk: '47',
  'south gyeongsang': '48', gyeongsangnam: '48', jeju: '50',
};

export function regionCodeFromName(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  const n = name.trim();
  if (n.startsWith('전라북')) return '52'; // 개편 전 명칭
  const ko = REGIONS.find((r) => n.startsWith(r.short) || n === r.name);
  if (ko) return ko.code;
  const lower = n.toLowerCase();
  const key = Object.keys(EN).find((k) => lower.includes(k));
  return key ? EN[key] : undefined;
}
