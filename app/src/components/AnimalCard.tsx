/**
 * 보유 동물 카드. 동물 그림이 준비되면 silhouette 부분을 <Image>로 바꾸면 된다.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ArkView } from '../api';
import { ANIMAL_STATE_META, C, RARITY_LABEL } from '../theme';

type Animal = ArkView['animals'][number];

export function AnimalCard({ animal, onWake, canWake }: { animal: Animal; onWake: () => void; canWake: boolean }) {
  const meta = ANIMAL_STATE_META[animal.state];
  const faded = animal.state === 'LEFT';

  return (
    <View style={[styles.card, faded && { opacity: 0.55 }]}>
      <View style={[styles.silhouette, { borderColor: meta.color }]}>
        <Text style={styles.initial}>{animal.name.slice(0, 1)}</Text>
        {animal.state === 'DORMANT' && <Text style={styles.zz}>zZ</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>
          {animal.name} <Text style={styles.rarity}>{RARITY_LABEL[animal.rarity] ?? animal.rarity}</Text>
        </Text>
        <Text style={[styles.state, { color: meta.color }]}>{meta.label}</Text>
        {faded && <Text style={styles.note}>도감 기록은 남아 있어요</Text>}
      </View>
      {animal.state === 'DORMANT' && (
        <Pressable
          onPress={onWake}
          disabled={!canWake}
          style={({ pressed }) => [styles.wake, !canWake && styles.wakeOff, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.wakeText}>깨우기</Text>
          <Text style={styles.wakeCost}>10Wh</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(37,43,34,0.92)',
    borderColor: C.line,
    borderWidth: 1.5,
    borderRadius: 6,
    padding: 10,
  },
  silhouette: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    backgroundColor: C.panel2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: C.text, fontSize: 18, fontWeight: '700' },
  zz: { position: 'absolute', right: -6, top: -8, color: C.blue, fontWeight: '800', fontSize: 13 },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  rarity: { color: C.dim, fontSize: 11, fontWeight: '500' },
  state: { fontSize: 12, fontWeight: '600' },
  note: { color: C.dim, fontSize: 11 },
  wake: { backgroundColor: C.blue, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
  wakeOff: { backgroundColor: C.olive },
  wakeText: { color: C.bg, fontWeight: '800', fontSize: 13 },
  wakeCost: { color: C.bg, fontSize: 10 },
});
