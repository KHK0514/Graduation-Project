import { Image } from 'expo-image';

import GroundShadow from '../../../assets/figma/props/ground-shadow.svg';

import { At } from './SceneCanvas';

const EXPLORER = require('../../../assets/figma/sprites/explorer.png');

type Props = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 외부 장면의 발밑 접지 그림자 (20:440) — 위치는 Figma 좌표 */
  shadow?: { x: number; y: number };
};

/** 탐색자 스프라이트 (기존 탐색자 원본, object-contain) */
export function Explorer({ x, y, w, h, shadow }: Props) {
  return (
    <>
      {shadow ? (
        <At x={shadow.x} y={shadow.y} w={48} h={7}>
          <GroundShadow width={48} height={7} />
        </At>
      ) : null}
      <At x={x} y={y} w={w} h={h}>
        <Image source={EXPLORER} style={{ width: w, height: h }} contentFit="contain" accessibilityLabel="탐색자" />
      </At>
    </>
  );
}
