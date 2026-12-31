import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { localReviewDay } from '../src/review';
import { listStudyActivity } from '../src/study-progress-db';
import { activityLevel, getStudyPeriod, summarizeStudyPeriod, type StudyPeriod } from '../src/study-statistics';
import { cardCount, colors, Loading, Message, styles } from '../src/ui';
import { useStudyClock } from '../src/use-study-clock';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { MasteryFlower, VocabularyGarden } from '../src/vocabulary-garden';
import { getVocabularyMastery } from '../src/vocabulary-mastery-db';
import { masteryStages, totalVocabularyCards } from '../src/vocabulary-mastery';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const heatColors = ['#E9EEF6', '#C9DCFF', '#91BAFF', '#3069CE', '#174CA9'];
const monthFormat = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

function grammarCount(count: number) {
  return `${count} grammar ${count === 1 ? 'session' : 'sessions'}`;
}

function translationCount(count: number) {
  return `${count} translation ${count === 1 ? 'practice' : 'practices'}`;
}

export default function Statistics() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: 'activity' | 'words' }>();
  const words = tab === 'words';

  return <View style={styles.screen}>
    <View style={[local.switcher, local.statisticsTabs]} accessibilityRole="tablist">
      {(['activity', 'words'] as const).map(value => {
        const selected = words === (value === 'words');
        return <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected }}
          style={[local.switchButton, selected && local.switchSelected]} onPress={() => router.setParams({ tab: value })}>
          <Text style={[local.switchLabel, selected && local.accent]}>{value === 'words' ? 'Words' : 'Activity'}</Text>
        </Pressable>;
      })}
    </View>
    {words ? <WordStatistics /> : <ActivityStatistics />}
  </View>;
}

const percentFormat = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });

function WordStatistics() {
  const db = useSQLiteContext();
  const now = useStudyClock();
  const today = localReviewDay(now);
  const insets = useSafeAreaInsets();
  const result = useVocabularyQuery(useCallback(() => getVocabularyMastery(db, today), [db, today]));
  if (!result) return <View style={[styles.screen, styles.content]}><Loading /></View>;
  if ('error' in result) return <View style={[styles.screen, styles.content]}><Message error>Could not load vocabulary statistics.</Message></View>;

  const counts = result.data;
  const total = totalVocabularyCards(counts);
  return <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={local.section}>Vocabulary garden</Text>
      <Text style={styles.body}>{`${total.toLocaleString('en')} ${total === 1 ? 'word' : 'words'}`}</Text>
      {total > 0 ? <VocabularyGarden counts={counts} /> : <Text style={styles.body}>Add words to start your garden.</Text>}
    </View>
    {total > 0 && <View style={styles.panel}>
      {masteryStages.map(({ key, label }, index) => <View key={key} style={[local.metricRow, index > 0 && local.divider]}>
        <View style={local.flowerKey}><MasteryFlower stage={key} /></View>
        <View style={local.metricCopy}>
          <Text style={local.metricLabel}>{label}</Text>
          <Text style={local.caption}>{counts[key].toLocaleString('en')} {counts[key] === 1 ? 'word' : 'words'}</Text>
        </View>
        <Text style={local.metricValue}>{percentFormat.format(counts[key] / total)}</Text>
      </View>)}
    </View>}
  </ScrollView>;
}

function ActivityStatistics() {
  const db = useSQLiteContext();
  const now = useStudyClock();
  const today = localReviewDay(now);
  const insets = useSafeAreaInsets();
  const result = useVocabularyQuery(useCallback(() => listStudyActivity(db, today), [db, today]));
  const [period, setPeriod] = useState<StudyPeriod>('month');
  const [offset, setOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string>();
  const activity = useMemo(() => new Map(result && 'data' in result ? result.data.map(day => [day.day, day]) : []), [result]);

  if (!result) return <View style={[styles.screen, styles.content]}><Loading /></View>;
  if ('error' in result) return <View style={[styles.screen, styles.content]}><Message error>Could not load study history.</Message></View>;

  const range = getStudyPeriod(now, period, offset);
  const previous = getStudyPeriod(now, period, offset - 1);
  const totals = summarizeStudyPeriod(activity, range.dates);
  const previousTotals = summarizeStudyPeriod(activity, previous.dates);
  const selected = range.dates.find(date => localReviewDay(date) === (selectedKey ?? (offset === 0 ? today : '')));
  const selectedActivity = selected ? activity.get(localReviewDay(selected)) : undefined;
  const cells = [...Array<null>(range.leading).fill(null), ...range.dates];
  while (cells.length % 7) cells.push(null);
  const periodLabel = period === 'month' ? monthFormat.format(range.first)
    : `${shortDate.format(range.first)}${range.first.getFullYear() !== range.last.getFullYear() ? `, ${range.first.getFullYear()}` : ''} – ${shortDate.format(range.last)}, ${range.last.getFullYear()}`;
  const metrics = [
    { label: 'Active days', value: totals.activeDays, previous: previousTotals.activeDays },
    { label: 'Grammar sessions', value: totals.grammar, previous: previousTotals.grammar },
    { label: 'Translation practices', value: totals.translations, previous: previousTotals.translations },
    { label: 'Questions translated', value: totals.translatedQuestions, previous: previousTotals.translatedQuestions },
    { label: 'Cards reviewed', value: totals.cards, previous: previousTotals.cards },
  ];

  function movePeriod(change: number) {
    setOffset(value => Math.min(0, value + change));
    setSelectedKey(undefined);
  }

  return <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
    <View style={local.switcher}>
      {(['week', 'month'] as const).map(item => <Pressable key={item} accessibilityRole="button"
        accessibilityState={{ selected: item === period }} style={[local.switchButton, item === period && local.switchSelected]}
        onPress={() => { if (item !== period) { setPeriod(item); setOffset(0); setSelectedKey(undefined); } }}>
        <Text style={[local.switchLabel, item === period && local.accent]}>{item === 'week' ? 'Week' : 'Month'}</Text>
      </Pressable>)}
    </View>
    <View style={styles.panel}>
      <View style={local.periodNav}>
        <PeriodButton label={`Previous ${period}`} symbol="‹" onPress={() => movePeriod(-1)} />
        <Text accessibilityRole="header" style={local.periodLabel}>{periodLabel}</Text>
        <PeriodButton label={`Next ${period}`} symbol="›" disabled={offset === 0} onPress={() => movePeriod(1)} />
      </View>
      <View style={local.gridRow}>
        {weekdays.map(day => <Text key={day} style={local.weekday}>{day}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => <View key={row} style={local.gridRow}>
        {cells.slice(row * 7, (row + 1) * 7).map((date, index) => {
          if (!date) return <View key={index} style={local.slot} />;
          const key = localReviewDay(date);
          const day = activity.get(key);
          const level = activityLevel(day);
          const isSelected = selected?.getTime() === date.getTime();
          const future = key > today;
          const cardLabel = day?.reviewLogged && !day.cards ? 'card count unavailable' : `${cardCount(day?.cards ?? 0)} reviewed`;
          return <Pressable key={index} accessibilityRole="button" disabled={future}
            accessibilityState={{ selected: isSelected, disabled: future }}
            accessibilityLabel={`${fullDate.format(date)}, ${future ? 'upcoming' : `${grammarCount(day?.grammar ?? 0)}, ${translationCount(day?.translations ?? 0)}, ${day?.translatedQuestions ?? 0} questions translated, ${cardLabel}`}`}
            onPress={() => setSelectedKey(key)} style={local.slot}>
            <View style={[local.tile, { backgroundColor: future ? 'transparent' : heatColors[level] }, isSelected && local.tileSelected]}>
              <Text style={[local.tileText, level >= 3 && local.tileLight, future && local.tileFuture]}>{date.getDate()}</Text>
            </View>
          </Pressable>;
        })}
      </View>)}
      <View style={local.legend}>
        <Text style={local.caption}>Less</Text>
        {heatColors.map(color => <View key={color} style={[local.swatch, { backgroundColor: color }]} />)}
        <Text style={local.caption}>More</Text>
      </View>
      {selected && <View style={local.dayDetails} accessibilityLiveRegion="polite">
        <Text style={local.metricLabel}>{fullDate.format(selected)}</Text>
        <Text style={local.caption}>{`${grammarCount(selectedActivity?.grammar ?? 0)} · ${
          selectedActivity?.reviewLogged && !selectedActivity.cards ? 'Card count unavailable' : `${cardCount(selectedActivity?.cards ?? 0)} reviewed`
        }`}</Text>
        <Text style={local.caption}>{`${translationCount(selectedActivity?.translations ?? 0)} · ${selectedActivity?.translatedQuestions ?? 0} questions translated`}</Text>
      </View>}
    </View>
    <Text accessibilityRole="header" style={local.section}>Study totals</Text>
    <View style={styles.panel}>
      {metrics.map((metric, index) => <View key={metric.label} style={[local.metricRow, index > 0 && local.divider]}>
        <View style={local.metricCopy}>
          <Text style={local.metricLabel}>{metric.label}</Text>
          <Text style={local.caption}>{metric.previous.toLocaleString('en')} previous {period}</Text>
        </View>
        <Text style={local.metricValue}>{metric.value.toLocaleString('en')}</Text>
      </View>)}
      {(totals.hasUnknownCardCounts || previousTotals.hasUnknownCardCounts) &&
        <Text style={local.caption}>Some older reviews have no saved card count.</Text>}
    </View>
  </ScrollView>;
}

function PeriodButton({ label, symbol, disabled = false, onPress }: {
  label: string; symbol: string; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={[local.periodButton, disabled && local.buttonDisabled]}>
    <Text style={local.periodArrow}>{symbol}</Text>
  </Pressable>;
}

const font = { fontFamily: 'Inter' };
const local = StyleSheet.create({
  switcher: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#E8EDF5' },
  statisticsTabs: { marginHorizontal: 20, marginTop: 8 },
  flowerKey: { width: 32, height: 32 },
  switchButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  switchSelected: { backgroundColor: colors.surface },
  switchLabel: { ...font, color: colors.muted, fontSize: 14, fontWeight: '600' },
  accent: { color: colors.blueText },
  periodNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  periodButton: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueLight },
  buttonDisabled: { opacity: 0.35 },
  periodArrow: { color: colors.blueText, fontSize: 25, lineHeight: 30 },
  periodLabel: { ...font, flexShrink: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  gridRow: { flexDirection: 'row' },
  weekday: { ...font, flex: 1, textAlign: 'center', color: colors.muted, fontSize: 10 },
  slot: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2 },
  tile: { width: '100%', maxWidth: 42, aspectRatio: 1, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  tileSelected: { borderColor: '#101828' },
  tileText: { ...font, color: colors.text, fontSize: 12, fontWeight: '600' },
  tileLight: { color: colors.surface },
  tileFuture: { color: '#667085' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  dayDetails: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, gap: 3 },
  caption: { ...font, fontSize: 12, color: colors.muted },
  section: { ...font, color: colors.text, fontSize: 19, fontWeight: '700' },
  metricRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 6 },
  divider: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  metricCopy: { flex: 1, gap: 3 },
  metricLabel: { ...font, color: colors.text, fontSize: 14, fontWeight: '600' },
  metricValue: { ...font, color: colors.blueText, fontSize: 24, fontWeight: '700' },
});
