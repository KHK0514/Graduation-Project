/**
 * 부화 결과 뽑기 (팀 확정 Q13 + 임시값 N2) — 목업용. 최종 확률 계산은 서버 부화 서비스가 맡는다.
 *  1) 희귀도를 먼저 뽑는다: 일반 70% / 희귀 25% / 매우 희귀 5%
 *     (해당 희귀도의 종이 하나도 없으면 그 몫은 빼고 나머지 비율로 다시 나눈다)
 *  2) 같은 희귀도 안에서 종을 뽑는다: 아직 복원한 적 없는 종은 가중치 ×2
 */
import type { Rarity } from '@/data/species';

export const RARITY_WEIGHT: Record<Rarity, number> = { COMMON: 70, RARE: 25, EPIC: 5 };
export const UNOWNED_WEIGHT = 2;

export type PickCandidate = { code: string; rarity: Rarity };

function weighted<T>(items: T[], weightOf: (t: T) => number, rnd: number): T {
  const total = items.reduce((s, t) => s + weightOf(t), 0);
  let r = rnd * total;
  for (const t of items) {
    r -= weightOf(t);
    if (r < 0) return t;
  }
  return items[items.length - 1];
}

/** rng는 테스트에서 고정값을 넣기 위한 것 (기본 Math.random) */
export function pickSpecies(
  candidates: PickCandidate[],
  owned: ReadonlySet<string>,
  rng: () => number = Math.random,
): string {
  if (candidates.length === 0) throw new Error('부화할 종이 없습니다');
  const rarities = (Object.keys(RARITY_WEIGHT) as Rarity[]).filter((r) => candidates.some((c) => c.rarity === r));
  const rarity = weighted(rarities, (r) => RARITY_WEIGHT[r], rng());
  const pool = candidates.filter((c) => c.rarity === rarity);
  return weighted(pool, (c) => (owned.has(c.code) ? 1 : UNOWNED_WEIGHT), rng()).code;
}
