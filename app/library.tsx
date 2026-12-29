import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BottomNavigation } from '../src/home';
import { topics } from '../src/topics';
import { Action, cardCount, colors, Loading, Message, styles } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { listTopicCounts } from '../src/vocabulary-db';

export default function Vocabulary() {
  const router = useRouter();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(() => listTopicCounts(db), [db]));
  const counts = new Map(result && 'data' in result ? result.data.map(({ topicId, count }) => [topicId, count]) : []);

  return <View style={styles.screen}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Vocabulary</Text>
      <Action label="Import cards" onPress={() => router.push('/import')} />
      <Text accessibilityRole="header" style={styles.section}>Topics</Text>
      {!result && <Loading />}
      {result && 'error' in result && <Message error>Could not load card counts.</Message>}
      <View style={[styles.panel, { paddingVertical: 2, gap: 0 }]}>
        {topics.map((topic, index) => <Pressable
          key={topic.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } })}
          style={({ pressed }) => [styles.row, {
            borderTopWidth: index === 0 ? 0 : 1,
            borderColor: colors.border,
            opacity: pressed ? 0.6 : 1,
          }]}
        >
          <Text style={[styles.label, styles.rowText]}>{topic.name}</Text>
          {result && 'data' in result && <Text style={styles.body}>{cardCount(counts.get(topic.id) ?? 0)}</Text>}
          <Text importantForAccessibility="no" style={[styles.body, { fontSize: 22 }]}>›</Text>
        </Pressable>)}
      </View>
    </ScrollView>
    <BottomNavigation
      activeTab="Library"
      onToday={() => router.dismissTo('/')}
      onProfile={() => router.replace('/profile')}
    />
  </View>;
}
