import { Image } from 'expo-image';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { PanelRail } from '@/components/metal';
import { palette } from '@/theme/tokens';

/** Figma 장면 프레임 크기 (13:243 공간 · 캐릭터 · 상호작용) */
export const SCENE_W = 366;
export const SCENE_H = 348;
/** 장면 음영 #071008 @ 12% */
const SHADE = 'rgba(7,16,8,0.12)';

const ScaleContext = createContext(1);

type Props = {
  /** require()로 불러온 로컬 이미지 */
  background: number;
  /** Figma 배경 불투명도 (화면마다 다름: 0.95, 0.68, 0.4 …) */
  backgroundOpacity: number;
  /** 0~1 장면 어둡게 (방주 전력 단계: 부족 → 빛이 약해짐, 방전 → 조명 꺼짐). 배경만 덮고 버튼·캐릭터는 그대로 */
  dim?: number;
  children?: ReactNode;
};

/**
 * 장면 영역: 배경은 영역 전체를 채우고, 캐릭터·태그·핫스팟은
 * 366×348 디자인 좌표 그대로 배치한 뒤 영역에 맞게 비율 확대/축소한다.
 */
export function SceneCanvas({ background, backgroundOpacity, dim = 0, children }: Props) {
  const [box, setBox] = useState({ w: SCENE_W, h: SCENE_H });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== box.w || height !== box.h) setBox({ w: width, h: height });
  };
  const scale = Math.min(box.w / SCENE_W, box.h / SCENE_H);

  return (
    <View style={styles.root}>
      <View style={styles.area} onLayout={onLayout}>
        <Image source={background} style={[StyleSheet.absoluteFill, { opacity: backgroundOpacity }]} contentFit="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SHADE }]} pointerEvents="none" />
        {dim > 0 ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.void, opacity: dim }]} pointerEvents="none" />
        ) : null}
        <View
          style={[
            styles.canvas,
            {
              left: (box.w - SCENE_W * scale) / 2,
              top: box.h - SCENE_H * scale,
              transform: [{ scale }],
            },
          ]}
        >
          <ScaleContext.Provider value={scale}>{children}</ScaleContext.Provider>
        </View>
      </View>
      <PanelRail />
    </View>
  );
}

export function useSceneScale() {
  return useContext(ScaleContext);
}

/** 디자인 좌표(px)로 절대 배치 */
export function At({
  x,
  y,
  w,
  h,
  children,
  style,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[{ position: 'absolute', left: x, top: y, width: w, height: h }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  area: { flex: 1, overflow: 'hidden', backgroundColor: palette.void },
  canvas: {
    position: 'absolute',
    width: SCENE_W,
    height: SCENE_H,
    transformOrigin: 'top left',
  },
});
