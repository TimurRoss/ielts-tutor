import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { View } from 'react-native';
import { initializeGrammar } from '../src/grammar-db';
import { initializeMistakesHistory } from '../src/mistakes-db';
import { restoreDailyReminder } from '../src/reminders';
import { initializeStreakTargets } from '../src/study-progress-db';
import { colors, Loading, styles } from '../src/ui';
import { ReleaseUpdatePrompt, ReleaseUpdateProvider } from '../src/updates';
import { initializeVocabulary } from '../src/vocabulary-db';

const config = Constants.expoConfig;
const repositoryPath: unknown = config?.extra?.githubRepository;
const repositoryParts = typeof repositoryPath === 'string' ? repositoryPath.split('/') : [];
const repository = repositoryParts.length === 2 ? { owner: repositoryParts[0], name: repositoryParts[1] } : undefined;

async function initializeDatabase(db: SQLiteDatabase) {
  await initializeVocabulary(db);
  await initializeGrammar(db);
  await initializeStreakTargets(db);
  await initializeMistakesHistory(db);
}

export default function Layout() {
  useEffect(() => { void restoreDailyReminder().catch(() => undefined); }, []);
  const [fontsLoaded, fontError] = useFonts({ Inter: require('../assets/home/InterVariable.ttf') });
  if (!fontsLoaded && !fontError) {
    return <View style={[styles.screen, { justifyContent: 'center' }]}><Loading /></View>;
  }

  return <ReleaseUpdateProvider repository={repository} installedVersion={config?.version ?? 'Unknown'}>
    <ReleaseUpdatePrompt />
    <Suspense fallback={<View style={[styles.screen, { justifyContent: 'center' }]}><Loading /></View>}>
      <SQLiteProvider databaseName="vocabulary.db" onInit={initializeDatabase} useSuspense>
        <StatusBar style="dark" />
        <Stack screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="review" options={{ headerShown: false }} />
          <Stack.Screen name="grammar-review" options={{ title: 'Grammar review' }} />
          <Stack.Screen name="suggested-words/[topicId]" options={{ headerShown: false }} />
          <Stack.Screen name="grammar-session/[topicId]" options={{ headerShown: false }} />
          <Stack.Screen name="grammar-translation/[topicId]" options={{ title: 'Translation practice' }} />
          <Stack.Screen name="quick-capture" options={{ title: 'Add vocabulary cards' }} />
          <Stack.Screen name="new-words" options={{ title: 'New Words' }} />
          <Stack.Screen name="move-new-word/[id]" options={{ title: 'Move to a topic' }} />
          <Stack.Screen name="library" options={{ headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="mistakes-history" options={{ title: 'Mistakes history' }} />
          <Stack.Screen name="statistics" options={{ title: 'Statistics' }} />
        </Stack>
      </SQLiteProvider>
    </Suspense>
  </ReleaseUpdateProvider>;
}
