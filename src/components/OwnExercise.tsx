import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MUSCLES, type Exercise, type Muscle } from '../data/exercises';
import type { Key } from '../i18n';
import { useT } from '../i18n/useT';
import { useKabe } from '../store/kabe';
import { radius, useColors, useThemedStyles, type Colors } from '../theme';
import { Pressable } from './Pressable';
import { Text, TextInput } from './Text';
import { Button } from './ui';

/**
 * Add any exercise, listed or not. The form opens from its button, and by itself when `query` (what is being searched for)
 * is not in the list. A name that already exists is reused, so it is never saved twice.
 */
export function OwnExercise({ query, onAdd }: { query: string; onAdd: (ex: Exercise) => void }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useT();
  const { allExercises, addCustomExercise } = useKabe();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null); // null: the name follows the search words
  const [muscle, setMuscle] = useState<Muscle>('Full body');

  const find = (name: string) => allExercises.find((x) => x.name.toLowerCase() === name.toLowerCase());
  const search = query.trim();
  const name = (typed ?? search).trim();

  if (!open && !(search.length > 1 && !find(search))) {
    return <Button title={t('pick.addOwn')} icon="add-circle" onPress={() => setOpen(true)} />;
  }

  const add = () => {
    onAdd(find(name) ?? addCustomExercise(name, muscle));
    setOpen(false);
    setTyped(null);
  };

  return (
    <View style={{ gap: 10 }}>
      <TextInput value={typed ?? search} onChangeText={setTyped} maxLength={60} placeholder={t('pick.ownName')} placeholderTextColor={colors.inkSoft} style={styles.input} />
      {name ? <Text style={styles.label}>{t('pick.addCustom', { name })}</Text> : null}
      <View style={styles.chips}>
        {MUSCLES.map((m) => (
          <Pressable key={m} onPress={() => setMuscle(m)} style={[styles.chip, muscle === m && styles.chipOn]}>
            <Text style={[styles.chipText, muscle === m && { color: colors.onPrimary }]}>{t(`muscle.${m}` as Key)}</Text>
          </Pressable>
        ))}
      </View>
      <Button title={t('pick.create')} icon="add-circle" disabled={!name} onPress={add} />
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  input: { paddingVertical: 10, fontSize: 15, color: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink },
});
