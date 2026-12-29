import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Action, colors, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';
import { getCard, markVocabularyCardLearned, updateVocabularyCard } from '../../src/vocabulary-db';

export default function Flashcard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [revision, setRevision] = useState(0);
  const result = useVocabularyQuery(useCallback(() => {
    const cardId = Number(id);
    return Number.isSafeInteger(cardId) && cardId > 0 ? getCard(db, cardId) : Promise.resolve(null);
  }, [db, id, revision]));
  const [showDefinition, setShowDefinition] = useState(false);
  const card = result && 'data' in result ? result.data : null;

  const [draft, setDraft] = useState<{ term: string; definition: string }>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(change: () => Promise<void>, failure: string) {
    setSaving(true);
    setError('');
    try {
      await change();
      setRevision(value => value + 1);
      setDraft(undefined);
    } catch (problem) {
      setError(problem instanceof Error && problem.message === 'This card changed. Reopen it and try again.'
        ? problem.message : failure);
    } finally {
      setSaving(false);
    }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" style={styles.screen} contentContainerStyle={styles.content}>
    <Stack.Screen options={{ title: card?.topicName ?? 'Flashcard' }} />
    {!result && <Loading />}
    {result && !card && <Message error>{'error' in result ? 'Could not load this card.' : 'Card not found.'}</Message>}
    {error ? <Message error>{error}</Message> : null}
    {card && draft && <View style={styles.panel}>
      <Text style={styles.section}>Edit card</Text>
      <Text style={styles.label}>Term</Text>
      <TextInput accessibilityLabel="Term" style={styles.input} value={draft.term} multiline editable={!saving}
        onChangeText={term => setDraft(value => value && { ...value, term })} />
      <Text style={styles.label}>Definition</Text>
      <TextInput accessibilityLabel="Definition" style={styles.input} value={draft.definition} multiline editable={!saving}
        onChangeText={definition => setDraft(value => value && { ...value, definition })} />
      <Action label="Save changes" disabled={saving || !draft.term.trim() || !draft.definition.trim()}
        onPress={() => void save(() => updateVocabularyCard(db, card, draft), 'Could not save this card. Try again.')} />
      <Action label="Cancel" secondary disabled={saving} onPress={() => { setError(''); setDraft(undefined); }} />
    </View>}
    {card && !draft && <>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={showDefinition ? 'Shows the term' : 'Shows the definition'}
        onPress={() => setShowDefinition(!showDefinition)}
        style={({ pressed }) => [styles.panel, {
          minHeight: 300, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 18,
          backgroundColor: showDefinition ? colors.blueLight : colors.surface,
          opacity: pressed ? 0.8 : 1,
        }]}
      >
        <Text style={[styles.label, { color: colors.blueText }]}>{showDefinition ? 'Definition' : 'Term'}</Text>
        <Text style={[styles.title, { fontSize: showDefinition ? 24 : 32, textAlign: 'center' }]}>
          {showDefinition ? card.definition : card.term}
        </Text>
        <Text style={styles.body}>{showDefinition ? 'Show term' : 'Reveal definition'}</Text>
      </Pressable>
      {showDefinition && card.example && <View style={styles.panel}>
        <Text style={styles.label}>Example</Text>
        <Text style={styles.body}>{card.example}</Text>
      </View>}
      {card.dueOn ? <Message>In your review schedule · Due {card.dueOn}</Message> :
        <Action label="Mark as learned" disabled={saving}
          onPress={() => void save(() => markVocabularyCardLearned(db, card.id), 'Could not schedule this card. Try again.')} />}
      <Action label="Edit card" secondary disabled={saving} onPress={() => {
        setError('');
        setDraft({ term: card.term, definition: card.definition });
      }} />
    </>}
  </ScrollView>;
}
