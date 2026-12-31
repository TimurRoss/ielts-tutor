import { Image, StyleSheet, View } from 'react-native';
import { vocabularyGarden, type MasteryStage, type VocabularyMastery } from './vocabulary-mastery';

const flowers = {
  remembered: require('../assets/vocabulary-garden/bloom.png'),
  review: require('../assets/vocabulary-garden/half-open.png'),
  newOrWeak: require('../assets/vocabulary-garden/bud.png'),
};

export function MasteryFlower({ stage }: { stage: MasteryStage }) {
  return <Image source={flowers[stage]} resizeMode="contain" style={local.flower} accessible={false} />;
}

export function VocabularyGarden({ counts, compact = false }: { counts: VocabularyMastery; compact?: boolean }) {
  const garden = vocabularyGarden(counts);
  if (!garden.length) return null;
  const columns = compact ? 20 : 10;
  const rows = Array.from({ length: garden.length / columns }, (_, index) => garden.slice(index * columns, (index + 1) * columns));
  return <View style={[local.field, compact && local.compact]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {rows.map((row, index) => <View key={index} style={local.row}>
      {row.map((flower, position) => <View key={position} style={local.plot}><MasteryFlower stage={flower} /></View>)}
    </View>)}
  </View>;
}

const local = StyleSheet.create({
  field: { backgroundColor: '#F1F7EC', borderColor: '#DDE8D5', borderWidth: 1, borderRadius: 15, padding: 8 },
  compact: { padding: 6, borderRadius: 12 },
  row: { flexDirection: 'row' },
  plot: { flex: 1, aspectRatio: 1, padding: 1 },
  flower: { width: '100%', height: '100%' },
});
