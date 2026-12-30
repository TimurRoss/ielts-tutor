import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import { Action, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';
import { getCard, getVocabularyTopics, newWordsTopicId, sortNewVocabularyCard } from '../../src/vocabulary-db';

export default function MoveNewWord() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cardId = Number(id);
  const router = useRouter();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(async () => {
    if (!Number.isSafeInteger(cardId) || cardId < 1) return null;
    const [card, topics] = await Promise.all([getCard(db, cardId), getVocabularyTopics(db)]);
    return card?.topicId === newWordsTopicId ? { card, topics } : null;
  }, [db, cardId]));
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const data = result && 'data' in result ? result.data : null;
  const matches = data?.topics.filter(topic => topic.name.toLowerCase().includes(query.trim().toLowerCase()));

  async function move(destination: Parameters<typeof sortNewVocabularyCard>[2]) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      await sortNewVocabularyCard(db, cardId, destination);
      router.dismissTo('/new-words');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not move this card. Try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {!result && <Loading />}
    {result && !data && <Message error>{'error' in result ? 'Could not load the card.' : 'This card is no longer in New Words.'}</Message>}
    {data && <>
      <View style={styles.panel}>
        <Text style={styles.section}>{data.card.term}</Text>
        <Text style={styles.body}>{data.card.definition}</Text>
      </View>
      {error && <Message error>{error}</Message>}
      {creating ? <View style={styles.panel}>
        <Text style={styles.label}>Topic name</Text>
        <TextInput style={styles.input} accessibilityLabel="Topic name" autoFocus editable={!busy} maxLength={80}
          value={newName} onChangeText={setNewName} />
        <Action label="Create topic and move card" disabled={busy || !newName.trim()}
          onPress={() => void move({ newTopicName: newName })} />
        <Action label="Choose an existing topic" secondary disabled={busy}
          onPress={() => { setCreating(false); setError(''); }} />
      </View> : <>
        <Action label="Create topic" secondary disabled={busy} onPress={() => { setCreating(true); setError(''); }} />
        <TextInput style={styles.input} accessibilityLabel="Find a topic" placeholder="Find a topic" value={query}
          editable={!busy} onChangeText={setQuery} />
        {matches?.length === 0 && <Message>No matching topics.</Message>}
        {matches?.map(topic => <Action key={topic.id} label={topic.name} secondary disabled={busy}
          onPress={() => void move({ topicId: topic.id })} />)}
      </>}
    </>}
  </ScrollView>;
}
