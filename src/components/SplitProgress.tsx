import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '../i18n/useT';
import { changeSinceFirst, splitProgress, type ProgressPoint } from '../lib/splitProgress';
import type { Routine } from '../store/kabe';
import type { Workout } from '../lib/workout';
import { useThemedStyles, type Colors } from '../theme';
import { Pressable } from './Pressable';
import { Text } from './Text';

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/**
 * One line per exercise of a split: the latest best set, how it changed since the first session, and small bars of the last
 * sessions. Tap a line to see every set, session by session.
 */
export function SplitProgress({ routine, workouts }: { routine: Routine; workouts: Workout[] }) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useT();
  const [open, setOpen] = useState<string | null>(null);
  const { sessions, exercises } = useMemo(() => splitProgress(routine, workouts), [routine, workouts]);
  const best = (p: ProgressPoint) => (p.weight > 0 ? `${p.weight} kg × ${p.reps}` : t('split.reps', { r: p.reps }));

  if (!sessions) return <Text style={[styles.sub, styles.box]}>{t('split.noProgress')}</Text>;

  return (
    <View style={styles.box}>
      <Text style={styles.sub}>{t('split.hint', { n: sessions })}</Text>
      {exercises.map((ex) => {
        const last = ex.points[ex.points.length - 1];
        const change = changeSinceFirst(ex.points);
        const text = !last
          ? t('split.notDone')
          : !change
            ? t('split.first')
            : change.direction === 'same' && !change.reps
              ? t('split.same')
              : [change.weight ? `${signed(change.weight)} kg` : '', change.reps ? t('split.reps', { r: signed(change.reps) }) : ''].filter(Boolean).join('\n');
        return (
          <View key={ex.exerciseId} style={styles.exercise}>
            <Pressable style={styles.line} disabled={!last} onPress={() => setOpen(open === ex.exerciseId ? null : ex.exerciseId)} accessibilityRole={last ? 'button' : undefined}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>{ex.name}</Text>
                <Text style={styles.sub}>{last ? best(last) : '—'}</Text>
              </View>
              {ex.points.length > 1 ? <Bars points={ex.points.slice(-8)} /> : null}
              <Text style={[styles.change, change?.direction === 'up' && styles.up, change?.direction === 'down' && styles.down]}>{text}</Text>
            </Pressable>
            {open === ex.exerciseId
              ? ex.points
                  .slice(-6)
                  .reverse()
                  .map((p) => (
                    <View key={p.workoutId} style={styles.history}>
                      <Text style={styles.date}>{p.date.slice(5).split('-').reverse().join('/')}</Text>
                      <Text style={styles.sets}>{p.sets.map((s) => (s.weight > 0 ? `${s.weight}×${s.reps}` : `${s.reps}`)).join('   ')}</Text>
                    </View>
                  ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

/** The heaviest set of each session (reps when no weight is used), the newest bar darkest. */
function Bars({ points }: { points: ProgressPoint[] }) {
  const styles = useThemedStyles(makeStyles);
  const values = points.map((p) => (points.some((x) => x.weight > 0) ? p.weight : p.reps));
  const max = Math.max(...values);
  const floor = Math.min(...values) * 0.7; // start below the lowest, so small steps can be seen
  return (
    <View style={styles.bars}>
      {values.map((v, i) => (
        <View key={points[i].workoutId} style={[styles.bar, { height: max > floor ? 4 + ((v - floor) / (max - floor)) * 22 : 4 }, i === values.length - 1 && styles.barLast]} />
      ))}
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  box: { paddingBottom: 8, paddingLeft: 2 },
  sub: { fontSize: 12, color: colors.inkSoft },
  exercise: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 6, paddingTop: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 14, fontWeight: '600', color: colors.ink },
  change: { fontSize: 12, fontWeight: '700', color: colors.inkSoft, textAlign: 'right', width: 92 },
  up: { color: colors.primaryDark },
  down: { color: colors.danger },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 26 },
  bar: { width: 5, borderRadius: 2, backgroundColor: colors.line, opacity: 0.45 },
  barLast: { backgroundColor: colors.primary, opacity: 1 },
  history: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  date: { fontSize: 12, color: colors.inkSoft, width: 42 },
  sets: { flex: 1, fontSize: 13, color: colors.ink },
});
