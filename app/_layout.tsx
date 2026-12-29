import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense } from 'react';
import { View } from 'react-native';
import { colors, Loading, styles } from '../src/ui';
import { initializeVocabulary } from '../src/vocabulary-db';

export default function Layout() {
  return <Suspense fallback={<View style={[styles.screen, { justifyContent: 'center' }]}><Loading /></View>}>
    <SQLiteProvider databaseName="vocabulary.db" onInit={initializeVocabulary} useSuspense>
      <StatusBar style="dark" />
      <Stack screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
      }}>
        <Stack.Screen name="index" options={{ title: 'IELTS Tutor' }} />
      </Stack>
    </SQLiteProvider>
  </Suspense>;
}
