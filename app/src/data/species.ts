import type { FC } from 'react';
import type { SvgProps } from 'react-native-svg';

import FoxDex from '../../assets/figma/animals/fox-dex.svg';
import FoxRoom from '../../assets/figma/animals/fox-room.svg';
import GeckoDex from '../../assets/figma/animals/gecko-dex.svg';
import GeckoRoom from '../../assets/figma/animals/gecko-room.svg';
import LopDex from '../../assets/figma/animals/lop-dex.svg';
import LopReveal from '../../assets/figma/animals/lop-reveal.svg';
import LopRoom from '../../assets/figma/animals/lop-room.svg';

/** 1차 도감 종 수 (Q4 확정: 1차 15종, 이후 20종) */
export const DEX_TOTAL = 15;

export type Rarity = 'COMMON' | 'RARE' | 'EPIC';

export type Species = {
  code: string;
  nameKo: string;
  description: string;
  rarity: Rarity; // ⚠ N2: 등급 배정 미확정 — 임시값
  /** 생활실 스프라이트와 Figma 크기 */
  room: { Svg: FC<SvgProps>; w: number; h: number };
  dex: { Svg: FC<SvgProps>; w: number; h: number };
  reveal?: { Svg: FC<SvgProps>; w: number; h: number };
};

/** Figma 시안이 있는 3종. 나머지 12종은 아트·정보가 나오면 추가 */
export const SPECIES: Species[] = [
  {
    code: 'holland-lop',
    nameKo: '홀랜드 롭',
    description: '작은 체구와 아래로 처진 귀가 특징인 집토끼 품종입니다.',
    rarity: 'COMMON',
    room: { Svg: LopRoom, w: 100, h: 79 },
    dex: { Svg: LopDex, w: 77, h: 62 },
    reveal: { Svg: LopReveal, w: 166, h: 130 },
  },
  {
    code: 'fennec-fox',
    nameKo: '사막여우',
    description: '몸에 비해 아주 큰 귀로 열을 식히는, 사막에 사는 작은 여우입니다.',
    rarity: 'RARE',
    room: { Svg: FoxRoom, w: 105, h: 83 },
    dex: { Svg: FoxDex, w: 77, h: 62 },
  },
  {
    code: 'leopard-gecko',
    nameKo: '레오파드게코',
    description: '표범 같은 점무늬를 가진 야행성 도마뱀붙이입니다.',
    rarity: 'COMMON',
    room: { Svg: GeckoRoom, w: 91, h: 71 },
    dex: { Svg: GeckoDex, w: 77, h: 62 },
  },
];

export function findSpecies(code: string | undefined): Species | undefined {
  return SPECIES.find((s) => s.code === code);
}
