import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { grammarDifficulties, parseGrammarPassMark, type Difficulty } from './grammar';
import { getGrammarPassMarks, saveGrammarPassMarks } from './grammar-db';
import { Action, Loading, Message, styles } from './ui';
import { useVocabularyQuery } from './use-vocabulary-query';

export function GrammarPassMarkSettings() {
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(() => getGrammarPassMarks(db), [db]));
  if (!result) return <Loading />;
  if ('error' in result) return <Message error>Could not load grammar pass marks.</Message>;
  return <PassMarkForm marks={result.data} key={`${result.data.medium}:${result.data.hard}`} />;
}

function PassMarkForm({ marks }: { marks: Record<Difficulty, number> }) {
  const db = useSQLiteContext();
  const [values, setValues] = useState({ medium: String(marks.medium), hard: String(marks.hard) });
  const [saved, setSaved] = useState(marks);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const medium = parseGrammarPassMark(values.medium);
  const hard = parseGrammarPassMark(values.hard);

  async function save() {
    if (busy) return;
    if (medium === null || hard === null) {
      setError(true);
      setMessage('Enter whole percentages from 1 to 100.');
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setMessage('');
    try {
      await saveGrammarPassMarks(db, { medium, hard });
      setSaved({ medium, hard });
      setError(false);
      setMessage('Pass marks saved.');
    } catch {
      setError(true);
      setMessage('Could not save pass marks. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.panel}>
    <Text accessibilityRole="header" style={styles.section}>Grammar pass marks</Text>
    <Text style={styles.body}>Changes apply to new attempts. Topics you have unlocked stay open.</Text>
    {grammarDifficulties.map(difficulty => {
      const label = difficulty === 'medium' ? 'Medium pass mark (%)' : 'Hard pass mark (%)';
      return <View key={difficulty} style={{ gap: 6 }}>
        <Text style={styles.label}>{label}</Text>
        <TextInput accessibilityLabel={label} style={styles.input} keyboardType="number-pad"
          maxLength={3} editable={!busy} value={values[difficulty]}
          onChangeText={value => { setValues(previous => ({ ...previous, [difficulty]: value })); setMessage(''); }} />
      </View>;
    })}
    <Action label="Save pass marks" secondary disabled={busy || (medium === saved.medium && hard === saved.hard)}
      onPress={() => void save()} />
    {!!message && <Text style={error ? styles.error : styles.body} accessibilityLiveRegion="polite">{message}</Text>}
  </View>;
}
