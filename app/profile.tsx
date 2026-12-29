import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { BottomNavigation } from '../src/home';
import { Action, colors, styles } from '../src/ui';

export default function Profile() {
  const router = useRouter();
  return <View style={styles.screen}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Profile</Text>
      <View style={styles.panel}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{
            alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueLight,
            borderRadius: 24, width: 48, height: 48,
          }}>
            <Text style={[styles.label, { color: colors.blueText }]}>MA</Text>
          </View>
          <View>
            <Text style={styles.section}>Minh Anh</Text>
            <Text style={styles.body}>Target band 7.0</Text>
          </View>
        </View>
        <Action label="Settings" secondary onPress={() => router.push('/settings')} />
      </View>
    </ScrollView>
    <BottomNavigation
      activeTab="Profile"
      onToday={() => router.dismissTo('/')}
      onReview={() => router.replace('/review')}
      onLibrary={() => router.replace('/library')}
    />
  </View>;
}
