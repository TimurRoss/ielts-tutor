import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { getStreakTargets, saveStreakTargets } from './study-progress-db';
import { parseStreakTarget, sameStreakTargets } from './streak-targets';
import { Action, Loading, Message, styles } from './ui';
import { useStudyClock } from './use-study-clock';
import { useVocabularyQuery } from './use-vocabulary-query';

export function StreakTargetSettings() {
  const db = useSQLiteContext();
  const now = useStudyClock();
  const [revision, setRevision] = useState(0);
  const result = useVocabularyQuery(useCallback(() => getStreakTargets(db, now), [db, now, revision]));
  const [draft, setDraft] = useState<{ grammar: string; cards: string; translations: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);

  if (!result) return <Loading />;
  if ('error' in result) return <Message error>Could not load streak goals.</Message>;

  const { current, pending } = result.data;
  const existing = pending ?? current;
  const values = draft ?? { grammar: String(existing.grammar), cards: String(existing.cards), translations: String(existing.translations) };
  const grammar = parseStreakTarget(values.grammar);
  const cards = parseStreakTarget(values.cards);
  const translations = parseStreakTarget(values.translations);
  const next = grammar === null || cards === null || translations === null ? null : { grammar, cards, translations };
  const unchanged = next !== null && sameStreakTargets(next, existing);

  async function save() {
    if (saving.current || !next || unchanged) return;
    saving.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      await saveStreakTargets(db, next);
      setRevision(value => value + 1);
      setDraft(undefined);
    } catch {
      setError('Could not save your streak goals. Try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <View style={styles.panel}>
    <Text accessibilityRole="header" style={styles.section}>Daily streak goals</Text>
    <Text style={styles.body}>Changes apply tomorrow. Complete the lesson and pass its topic test for grammar credit. Each reviewed card counts once per day.</Text>
    <Text style={styles.label}>Minimum passed grammar lessons</Text>
    <TextInput accessibilityLabel="Minimum passed grammar lessons" testID="streak-min-grammar" style={styles.input} keyboardType="number-pad"
      value={values.grammar} editable={!busy} onChangeText={value => setDraft({ ...values, grammar: value })} />
    <Text style={styles.label}>Minimum reviewed cards</Text>
    <TextInput accessibilityLabel="Minimum reviewed cards" testID="streak-min-cards" style={styles.input} keyboardType="number-pad"
      value={values.cards} editable={!busy} onChangeText={value => setDraft({ ...values, cards: value })} />
    <Text style={styles.label}>Minimum translation practices</Text>
    <TextInput accessibilityLabel="Minimum translation practices" testID="streak-min-translations" style={styles.input} keyboardType="number-pad"
      value={values.translations} editable={!busy} onChangeText={value => setDraft({ ...values, translations: value })} />
    {!next && <Text style={styles.error}>Enter whole numbers of at least one.</Text>}
    <Action label="Save streak goals" secondary disabled={busy || !next || unchanged} onPress={() => void save()} />
    {pending && <Text accessibilityLiveRegion="polite" style={styles.body}>
      Starts {pending.effectiveOn} · Today: {current.grammar} grammar, {current.cards} {current.cards === 1 ? 'card' : 'cards'}, {current.translations} {current.translations === 1 ? 'translation practice' : 'translation practices'}
    </Text>}
    {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
  </View>;
}
