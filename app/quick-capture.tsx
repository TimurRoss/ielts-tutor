import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import type { CardText } from '../src/card-import';
import { Action, Message, styles } from '../src/ui';
import { captureVocabularyCards } from '../src/vocabulary-db';

const blankCard: CardText = { term: '', definition: '' };
type Draft = CardText & { id: number };

export default function QuickCapture() {
  const router = useRouter();
  const { fromInbox } = useLocalSearchParams<{ fromInbox?: string }>();
  const db = useSQLiteContext();
  const nextId = useRef(1);
  const saving = useRef(false);
  const [drafts, setDrafts] = useState<Draft[]>([{ id: 0, ...blankCard }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const complete = drafts.every(card => card.term.trim() && card.definition.trim());

  function update(id: number, field: keyof CardText, value: string) {
    setDrafts(previous => previous.map(draft => draft.id === id ? { ...draft, [field]: value } : draft));
  }

  async function save() {
    if (saving.current || !complete) return;
    saving.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      await captureVocabularyCards(db, drafts);
      if (fromInbox === '1') router.dismissTo('/new-words');
      else router.replace('/new-words');
    } catch {
      setError('Could not save your cards. Try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" style={styles.screen} contentContainerStyle={styles.content}>
    {drafts.map((draft, index) => <View key={draft.id} style={styles.panel}>
      {drafts.length > 1 && <Text style={styles.section}>Card {index + 1}</Text>}
      <Text style={styles.label}>Term</Text>
      <TextInput accessibilityLabel={`Term for card ${index + 1}`} autoFocus style={styles.input}
        autoCapitalize="none" value={draft.term} onChangeText={value => update(draft.id, 'term', value)} editable={!busy} />
      <Text style={styles.label}>Translation or definition</Text>
      <TextInput accessibilityLabel={`Translation or definition for card ${index + 1}`} style={styles.input}
        autoCapitalize="none" multiline value={draft.definition}
        onChangeText={value => update(draft.id, 'definition', value)} editable={!busy} />
      {drafts.length > 1 && <Action label={`Remove card ${index + 1}`} secondary disabled={busy}
        onPress={() => setDrafts(previous => previous.filter(card => card.id !== draft.id))} />}
    </View>)}
    <Action label="Add another card" secondary disabled={busy || !complete} onPress={() => {
      const id = nextId.current++;
      setDrafts(previous => [...previous, { id, ...blankCard }]);
    }} />
    <Action label={busy ? 'Saving…' : 'Save to New Words'} disabled={busy || !complete} onPress={() => void save()} />
    {error && <Message error>{error}</Message>}
  </ScrollView>;
}
