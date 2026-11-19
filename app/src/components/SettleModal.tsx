/** 접속 시 정산 요약 팝업 (UC-01 8단계) */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SettleSummary } from '../api';
import { ANIMAL_STATE_META, C, REJECT_LABEL, STATUS_META } from '../theme';

function fmtHours(h: number) {
  if (h < 1) return '1시간 미만';
  const d = Math.floor(h / 24);
  const r = Math.round(h % 24);
  return d > 0 ? `${d}일 ${r}시간` : `${r}시간`;
}

export function SettleModal({ summary, onClose }: { summary: SettleSummary | null; onClose: () => void }) {
  if (!summary) return null;
  const s = summary;
  const before = STATUS_META[s.statusBefore];
  const after = STATUS_META[s.statusAfter];
  const recovered = s.statusBefore === 'BLACKOUT' && s.statusAfter !== 'BLACKOUT';

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <Text style={styles.eyebrow}>SETTLEMENT REPORT</Text>
          <Text style={styles.title}>
            {recovered ? '방주에 불이 다시 들어왔습니다' : `자리를 비운 ${fmtHours(s.elapsedHours)} 동안`}
          </Text>

          <View style={styles.rows}>
            <Row label="걸음" value={`${s.acceptedSteps.toLocaleString()}보`} />
            <Row label="충전" value={`+${s.chargedWh.toFixed(2)} Wh`} color={C.green} />
            <Row label="유지비 소모" value={`-${s.consumedWh.toFixed(2)} Wh`} color={C.red} />
            <Row label="방주 상태" value={`${before.label} → ${after.label}`} color={after.color} />
          </View>

          {s.blackoutHours > 0 && (
            <Text style={styles.warn}>정전이 {fmtHours(s.blackoutHours)} 동안 이어졌어요.</Text>
          )}

          {s.animalChanges.map((c) => (
            <Text key={c.id} style={[styles.animal, { color: ANIMAL_STATE_META[c.to].color }]}>
              · {c.name}: {ANIMAL_STATE_META[c.to].label}
              {c.to === 'DORMANT' ? ' (10Wh로 깨울 수 있어요)' : ''}
              {c.to === 'LEFT' ? ' (도감 기록은 유지)' : ''}
            </Text>
          ))}

          {s.rejectReasons.map((r) => (
            <Text key={r} style={styles.reject}>
              ※ {REJECT_LABEL[r] ?? r}
            </Text>
          ))}

          <Pressable onPress={onClose} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}>
            <Text style={styles.btnText}>확인</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, value, color = C.text }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,7,5,0.75)', justifyContent: 'center', padding: 24 },
  box: { backgroundColor: C.panel, borderColor: C.amber, borderWidth: 1.5, borderRadius: 6, padding: 20, gap: 10 },
  eyebrow: { color: C.amber, fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: C.text, fontSize: 20, fontWeight: '800' },
  rows: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 8, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: C.sub, fontSize: 14 },
  rowValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  warn: { color: C.red, fontSize: 13 },
  animal: { fontSize: 13, fontWeight: '600' },
  reject: { color: C.dim, fontSize: 12 },
  btn: { marginTop: 6, backgroundColor: C.amber, borderRadius: 4, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: C.bg, fontWeight: '800', fontSize: 15 },
});
