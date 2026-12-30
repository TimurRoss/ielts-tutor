import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Action, colors, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';
import { deleteVocabularyCard, getCard, markVocabularyCardLearned, newWordsTopicId, updateVocabularyCard } from '../../src/vocabulary-db';

export default function Flashcard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const focused = useRef(false);
  const currentId = useRef(id);
  const busy = useRef(false);
  const confirming = useRef(false);
  currentId.current = id;
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const [revision, setRevision] = useState(0);
  const [deletedId, setDeletedId] = useState<number>();
  const result = useVocabularyQuery(useCallback(() => {
    const cardId = Number(id);
    return Number.isSafeInteger(cardId) && cardId > 0 ? getCard(db, cardId) : Promise.resolve(null);
  }, [db, id, revision]));
  const [showDefinition, setShowDefinition] = useState(false);
  const loadedCard = result && 'data' in result ? result.data : null;
  const card = loadedCard?.id === Number(id) && loadedCard.id !== deletedId ? loadedCard : null;

  const [draft, setDraft] = useState<{ term: string; definition: string }>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(change: () => Promise<void>, failure: string) {
    if (busy.current) return;
    busy.current = true;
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
      busy.current = false;
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!card || busy.current || confirming.current) return;
    const target = card;
    const targetId = String(target.id);
    confirming.current = true;

    async function deleteCard() {
      confirming.current = false;
      if (busy.current || !focused.current || currentId.current !== targetId) return;
      busy.current = true;
      setSaving(true);
      setError('');
      try {
        await deleteVocabularyCard(db, target.id);
        setDeletedId(target.id);
        if (focused.current && currentId.current === targetId) {
          if (target.topicId === newWordsTopicId) router.dismissTo('/new-words');
          else router.dismissTo({ pathname: '/topic/[topicId]', params: { topicId: target.topicId } });
        }
      } catch {
        if (focused.current && currentId.current === targetId) setError('Could not delete this card. Try again.');
      } finally {
        busy.current = false;
        setSaving(false);
      }
    }

    Alert.alert('Delete card?', 'This card and its review schedule will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel', onPress: () => { confirming.current = false; } },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteCard() },
    ], { cancelable: true, onDismiss: () => { confirming.current = false; } });
  }

  return <ScrollView keyboardShouldPersistTaps="handled" style={styles.screen} contentContainerStyle={styles.content}>
    <Stack.Screen options={{ title: card?.topicId === newWordsTopicId ? 'New Words' : card?.topicName ?? 'Flashcard' }} />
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
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving}
        onPress={confirmDelete} style={({ pressed }) => ({
          minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center',
          backgroundColor: colors.errorLight, opacity: saving ? 0.48 : pressed ? 0.76 : 1,
        })}>
        <Text style={[styles.label, { color: colors.error }]}>Delete card</Text>
      </Pressable>
    </>}
  </ScrollView>;
}
