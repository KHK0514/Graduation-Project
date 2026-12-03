/**
 * 서버 ArkView → 앱 게임 상태.
 * 서버와 앱의 이름이 다른 부분을 여기서만 맞춘다.
 */
import type { ArkView, ServerWeather } from '@/api/types';
import { SPECIES } from '@/data/species';
import type { ArkPatch, GameState, SpeciesExtra } from '@/store/game';

function mapWeather(w: ServerWeather): GameState['weather'] {
  switch (w) {
    case 'ALERT':
      return { kind: 'alert' };
    case 'SNOW':
      return { kind: 'ok', condition: 'SNOW_COLD' };
    default:
      return { kind: 'ok', condition: w };
  }
}

/**
 * 서버 동물 → 앱 종 코드.
 * sprite나 이름이 앱 종과 맞으면 그 종(그림 있음), 아니면 `server-<animalId>` (물음표 그림으로 표시).
 * 1차 15종 목록이 서버·앱에서 하나로 정해지면 이 매칭은 animalId 표로 바꾼다 (docs/서버_수정요청.md 추가 3번).
 */
export function speciesCodeOf(a: ArkView['animals'][number]): string {
  const bySprite = SPECIES.find((s) => a.sprite && a.sprite.replace(/\.\w+$/, '') === s.code);
  const byName = SPECIES.find((s) => s.nameKo === a.name);
  return (bySprite ?? byName)?.code ?? `server-${a.animalId}`;
}

export function mapArkView(v: ArkView): ArkPatch {
  const speciesExtra: SpeciesExtra = {};
  const dex: GameState['dex'] = {};
  const animals = v.animals.map((a) => {
    const code = speciesCodeOf(a);
    if (code.startsWith('server-')) speciesExtra[code] = { nameKo: a.name, description: a.description };
    // 서버는 도감 개수만 주므로, 보유(떠난 동물 포함) 기록으로 도감 칸을 채운다
    dex[code] = { firstRestoredAt: '', count: (dex[code]?.count ?? 0) + 1 };
    return { id: `s${a.id}`, serverId: a.id, speciesCode: code, status: a.state };
  });

  return {
    power: {
      wh: v.ark.energyWh,
      capacityWh: v.ark.maxWh,
      powerSave: v.ark.powerSaving,
      blackoutSince: v.ark.blackoutSince,
      // 서버에 아직 없으면(수정 요청 9번 전) 0회 / 10회로 표시
      manualCharge: {
        usedToday: v.ark.manualCharge?.usedToday ?? 0,
        dailyLimit: v.ark.manualCharge?.dailyLimit ?? 10,
      },
    },
    weather: mapWeather(v.weather.type),
    animals,
    dex,
    speciesExtra,
    dexTotal: v.codex.total,
  };
}
