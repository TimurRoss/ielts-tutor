import { ScrollView } from 'react-native';
import { styles } from '../src/ui';
import { ReleaseUpdatePanel } from '../src/updates';

export default function Settings() {
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <ReleaseUpdatePanel />
  </ScrollView>;
}
