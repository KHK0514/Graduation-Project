import * as Location from 'expo-location';

import { regionCodeFromName } from '@/data/regions';

export type LocateResult =
  | { kind: 'ok'; regionCode: string }
  | { kind: 'denied' }
  | { kind: 'failed' };

/**
 * 대략적 위치 → 시/도 코드. 좌표는 이 함수 안에서만 쓰고 저장·전송하지 않는다.
 * 거부·실패 시 호출한 쪽에서 시/도 직접 선택으로 보낸다 (맑음 고정 없음 — 팀 합의 1번).
 */
export async function locateRegion(): Promise<LocateResult> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== Location.PermissionStatus.GRANTED) return { kind: 'denied' };
  try {
    const pos =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }));
    const [place] = await Location.reverseGeocodeAsync({
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    });
    const code = regionCodeFromName(place?.region) ?? regionCodeFromName(place?.city);
    return code ? { kind: 'ok', regionCode: code } : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}
