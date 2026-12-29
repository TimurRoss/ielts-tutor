import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { findTopic } from '../../src/topics';
import { colors, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';
import { getCard } from '../../src/vocabulary-db';

export default function Flashcard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(() => {
    const cardId = Number(id);
    return Number.isSafeInteger(cardId) && cardId > 0 ? getCard(db, cardId) : Promise.resolve(null);
  }, [db, id]));
  const [showDefinition, setShowDefinition] = useState(false);
  const card = result && 'data' in result ? result.data : null;

  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <Stack.Screen options={{ title: findTopic(card?.topicId)?.name ?? 'Flashcard' }} />
    {!result && <Loading />}
    {result && !card && <Message error>{'error' in result ? 'Could not load this card.' : 'Card not found.'}</Message>}
    {card && <Pressable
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
    </Pressable>}
  </ScrollView>;
}
