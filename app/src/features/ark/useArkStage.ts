import { useEffect, useState } from 'react';

import { useGame } from '@/store/game';

import { arkStage, sceneDim, type StageInfo } from './powerStage';

/** 남은 시간 표시가 흘러가도록 1분마다 다시 계산 */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function useArkStage(): StageInfo {
  const { state } = useGame();
  const now = useMinuteClock();
  return arkStage(
    {
      wh: state.power.wh,
      capacityWh: state.power.capacityWh,
      blackoutSince: state.power.blackoutSince,
      animals: state.animals,
    },
    now,
  );
}

/** 방주 장면(01·02·03·07)을 어둡게 덮는 정도 */
export function useArkDim(): number {
  const { state } = useGame();
  return sceneDim(state.power.wh, state.power.capacityWh);
}
