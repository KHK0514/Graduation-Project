import type { SpeciesExtra } from '@/store/game';

import { findSpecies, type Species } from './species';

export type SpeciesView = {
  code: string;
  nameKo: string;
  description: string;
  /** 그림이 있는 앱 종이면 정의, 서버에만 있는 종이면 undefined (물음표로 표시) */
  art?: Species;
};

/** 앱 종(그림 있음) 또는 서버에서 온 종(이름·설명만)을 같은 모양으로 */
export function speciesView(code: string | undefined, extra: SpeciesExtra): SpeciesView | undefined {
  if (!code) return undefined;
  const s = findSpecies(code);
  if (s) return { code, nameKo: s.nameKo, description: s.description, art: s };
  const e = extra[code];
  return e ? { code, nameKo: e.nameKo, description: e.description } : undefined;
}
