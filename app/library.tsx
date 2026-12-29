import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomNavigation } from '../src/home';
import { topics } from '../src/topics';
import { Loading, Message } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { listTopicCounts } from '../src/vocabulary-db';

const featuredTopics = ['environment', 'education', 'technology', 'health', 'work', 'society'];

const topicIcons: Record<string, { source: ImageSourcePropType; width: number; height: number; background: string }> = {
  environment: { source: require('../assets/library/environment.png'), width: 16.5, height: 16.5, background: '#E4F4EC' },
  education: { source: require('../assets/library/education.png'), width: 22, height: 19.25, background: '#E8F0FE' },
  technology: { source: require('../assets/library/technology.png'), width: 19.25, height: 19.25, background: '#FEF3C7' },
  health: { source: require('../assets/library/health.png'), width: 19.26, height: 16.5, background: '#FEE4E2' },
  work: { source: require('../assets/library/work.png'), width: 17.88, height: 16.5, background: '#E8F0FE' },
  society: { source: require('../assets/library/society.png'), width: 20.63, height: 15.15, background: '#E4F4EC' },
};

const orderedTopics = [
  ...featuredTopics.flatMap(id => topics.filter(topic => topic.id === id)),
  ...topics.filter(topic => !featuredTopics.includes(topic.id)),
];

function Icon({ source, width, height, tintColor }: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  tintColor?: string;
}) {
  return <Image accessible={false} source={source} resizeMode="contain" style={{ width, height, tintColor }} />;
}

export default function Vocabulary() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(() => listTopicCounts(db), [db]));
  const counts = new Map(result && 'data' in result ? result.data.map(({ topicId, count }) => [topicId, count]) : []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const filteredTopics = orderedTopics.filter(topic => topic.name.toLowerCase().includes(query.trim().toLowerCase()));

  function toggleSearch() {
    setSearchOpen(!searchOpen);
    setQuery('');
  }

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.title}>Library</Text>
        <Text style={styles.subtitle}>Vocabulary and grammar</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search library'}
        onPress={toggleSearch} style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}>
        <Icon source={require('../assets/library/search.png')} width={14.64} height={14.64} />
      </Pressable>
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {searchOpen && <TextInput accessibilityLabel="Search topics" placeholder="Search topics" autoFocus
        placeholderTextColor="#5D6B82" value={query} onChangeText={setQuery} style={styles.searchInput} />}
      <View style={styles.tabs}>
        <View accessibilityRole="tab" accessibilityState={{ selected: true }} style={styles.selectedTab}>
          <Icon source={require('../assets/library/books.png')} width={12} height={12.5} />
          <Text style={styles.selectedTabText}>Vocabulary</Text>
        </View>
        <View accessibilityRole="tab" accessibilityState={{ disabled: true }} style={styles.tab}>
          <Icon source={require('../assets/library/article.png')} width={13} height={11} />
          <Text style={styles.tabText}>Grammar topics</Text>
        </View>
      </View>
      {!result && <Loading />}
      {result && 'error' in result && <Message error>Could not load card counts.</Message>}
      {filteredTopics.length === 0 && <Message>No topics found.</Message>}
      <View style={styles.list}>
        {filteredTopics.map((topic, index) => {
          const icon = topicIcons[topic.id];
          const count = counts.get(topic.id) ?? 0;
          return <Pressable key={topic.id} accessibilityRole="button"
            onPress={() => router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } })}
            style={({ pressed }) => [
              styles.category,
              !query.trim() && index === featuredTopics.length && styles.catalogContinuation,
              pressed && styles.pressed,
            ]}>
            <View style={[styles.iconTile, { backgroundColor: icon?.background ?? '#E8F0FE' }]}>
              {icon ? <Icon source={icon.source} width={icon.width} height={icon.height} /> :
                <Icon source={require('../assets/library/books.png')} width={16} height={16} />}
            </View>
            <View style={styles.categoryText}>
              <Text style={styles.categoryName}>{topic.name}</Text>
              {result && 'data' in result && <Text style={styles.wordCount}>{count} {count === 1 ? 'word' : 'words'}</Text>}
            </View>
            <View style={styles.caret}>
              <Icon source={require('../assets/library/caret.png')} width={6.75} height={12.37} />
            </View>
          </Pressable>;
        })}
      </View>
    </ScrollView>
    <BottomNavigation activeTab="Library" onToday={() => router.dismissTo('/')} onProfile={() => router.replace('/profile')} />
  </View>;
}

const font = { fontFamily: 'Inter', includeFontPadding: false } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F5F7' },
  header: { height: 52, paddingHorizontal: 20, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleBlock: { gap: 2 },
  title: { ...font, color: '#101828', fontSize: 22, lineHeight: 27, fontWeight: '700' },
  subtitle: { ...font, color: '#5D6B82', fontSize: 12, lineHeight: 15 },
  searchButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E7EC', alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  searchInput: { ...font, backgroundColor: '#FFFFFF', color: '#101828', borderWidth: 1, borderColor: '#E4E7EC', borderRadius: 12, paddingHorizontal: 12, minHeight: 42, fontSize: 15 },
  tabs: { height: 42, padding: 4, flexDirection: 'row', backgroundColor: '#E9EDF3', borderRadius: 14, marginBottom: 2 },
  selectedTab: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#E4E7EC', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  selectedTabText: { ...font, color: '#101828', fontSize: 13, lineHeight: 16 },
  tabText: { ...font, color: '#5D6B82', fontSize: 13, lineHeight: 16, fontWeight: '500' },
  list: { gap: 10 },
  category: { height: 72, borderRadius: 18, borderWidth: 1, borderColor: '#E4E7EC', backgroundColor: '#FFFFFF', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  catalogContinuation: { marginTop: 70 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryText: { flex: 1, gap: 2 },
  categoryName: { ...font, color: '#101828', fontSize: 15, lineHeight: 18 },
  wordCount: { ...font, color: '#5D6B82', fontSize: 12, lineHeight: 15 },
  caret: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
