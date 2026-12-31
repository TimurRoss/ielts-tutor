import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DailyStudyProgress } from './study-progress-db';
import { VocabularyGarden } from './vocabulary-garden';
import { totalVocabularyCards, type VocabularyMastery } from './vocabulary-mastery';

const palette = {
  background: '#F4F5F7',
  white: '#FFFFFF',
  text: '#101828',
  muted: '#5D6B82',
  border: '#E4E7EC',
  blue: '#2563EB',
  blueText: '#1D4ED8',
  blueLight: '#E8F0FF',
  softBlue: '#E8F0FE',
  green: '#16835A',
  greenLight: '#E4F4EC',
  grayIcon: '#98A2B3',
};

const font = { fontFamily: 'Inter' };

const icons = {
  fire: require('../assets/home/fire.png'),
  clock: require('../assets/home/clock.png'),
  play: require('../assets/home/play.png'),
  cards: require('../assets/home/cards.png'),
  reviewButton: require('../assets/home/reviewButton.png'),
  check: require('../assets/home/check.png'),
  Today: require('../assets/home/today.png'),
  Review: require('../assets/home/review.png'),
  Library: require('../assets/home/library.png'),
  Profile: require('../assets/home/profile.png'),
};

type Tab = 'Today' | 'Review' | 'Library' | 'Profile';

const libraryNavigationIcons: Partial<Record<Tab, ImageSourcePropType>> = {
  Today: require('../assets/library/nav-today.png'),
  Library: require('../assets/library/nav-library.png'),
};

function Icon({ source, width, height, tintColor }: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  tintColor?: string;
}) {
  return <Image
    accessible={false}
    source={source}
    resizeMode="contain"
    style={{ width, height, tintColor }}
  />;
}

export function BottomNavigation({ activeTab = 'Today', onToday, onReview, onLibrary, onProfile }: {
  activeTab?: Tab;
  onToday?: () => void;
  onReview?: () => void;
  onLibrary?: () => void;
  onProfile?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const actions = { Today: onToday, Review: onReview, Library: onLibrary, Profile: onProfile };
  const tabs: Tab[] = ['Today', 'Review', 'Library', 'Profile'];
  return <View style={[styles.navigation, { paddingBottom: insets.bottom }]}>
    <View style={styles.navigationItems}>
      {tabs.map(tab => {
        const selected = activeTab === tab;
        const color = selected ? palette.blue : palette.grayIcon;
        return <Pressable
          key={tab}
          accessibilityRole="tab"
          accessibilityLabel={tab}
          accessibilityState={{ selected, disabled: !actions[tab] && !selected }}
          disabled={!actions[tab] && !selected}
          onPress={actions[tab]}
          style={styles.navigationItem}
        >
          <View style={styles.navigationIcon}>
            <Icon source={(activeTab === 'Library' ? libraryNavigationIcons[tab] : undefined) ?? icons[tab]} width={tab === 'Review' || tab === 'Profile' ? 18.68 : 17.25}
              height={tab === 'Review' ? 15.82 : tab === 'Profile' ? 18.68 : 17.97} tintColor={color} />
          </View>
          <Text style={[styles.navigationLabel, { color: selected ? palette.blue : '#667085', fontWeight: selected ? '400' : '500' }]}>{tab}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

export default function Home({ dueCount, grammarTitle, study, vocabularyMastery, onGrammar, onLibrary, onProfile,
  onReview, onStartReview, onStatistics, onVocabularyStatistics, onCapture }: {
  dueCount?: number;
  grammarTitle: string;
  study: DailyStudyProgress;
  vocabularyMastery?: VocabularyMastery;
  onGrammar?: () => void;
  onLibrary: () => void;
  onProfile: () => void;
  onReview: () => void;
  onStartReview: () => void;
  onVocabularyStatistics: () => void;
  onStatistics: () => void;
  onCapture: () => void;
}) {
  const insets = useSafeAreaInsets();
  const wordTotal = vocabularyMastery ? totalVocabularyCards(vocabularyMastery) : 0;
  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.greeting}>
          <Text style={styles.greetingLabel}>Good evening</Text>
          <Text accessibilityRole="header" style={styles.name}>Minh Anh</Text>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.streak}>
            <View style={{ opacity: study.streak > 0 ? 1 : 0.45 }}>
              <Icon source={icons.fire} width={9.62} height={11.82} />
            </View>
            <Text style={styles.streakLabel}>{study.streak}-day streak</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={onProfile} style={styles.avatar}>
            <Text style={styles.avatarLabel}>MA</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sessionCard}>
        <View style={styles.sessionBadge}>
          <View style={styles.smallIcon}><Icon source={icons.clock} width={10.56} height={10.56} /></View>
          <Text style={styles.badgeLabel}>15-MIN GRAMMAR</Text>
        </View>
        <View style={styles.sessionTitleBlock}>
          <Text accessibilityRole="header" textBreakStrategy="simple" style={styles.sessionTitle}>{grammarTitle}</Text>
          <Text style={styles.sessionSubtitle}>Medium · Grammar</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Start 15-min grammar session" accessibilityState={{ disabled: !onGrammar }} disabled={!onGrammar} onPress={onGrammar} style={styles.startButton}>
          <View style={styles.buttonIcon}><Icon source={icons.play} width={12.38} height={14.63} /></View>
          <Text style={styles.startLabel}>Start 15-min grammar session</Text>
        </Pressable>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={`Study statistics, ${study.weeklyTotal} of 7 goals this week`}
        style={({ pressed }) => [styles.weekCard, pressed && { opacity: 0.75 }]} onPress={onStatistics}>
        <View style={styles.weekHeading}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>This week</Text>
          <Text style={styles.weekCount}>{study.weeklyTotal} of 7 days  ›</Text>
        </View>
        <View style={styles.days}>
          {study.week.map(day => <View key={day.day} style={styles.day} accessible
            accessibilityLabel={`${day.name}${day.isToday ? ', today' : ''}${day.completed ? ', completed' : ''}`}>
            <View style={[styles.dayCircle, day.completed ? styles.completedDay : day.isToday ? styles.currentDay : styles.futureDay]}>
              {day.completed ? <Icon source={icons.check} width={10.15} height={7.31} /> :
                <Text style={[styles.dayInitial, { color: day.isToday ? palette.blue : palette.grayIcon }]}>{day.name[0]}</Text>}
            </View>
            <Text style={[styles.dayLabel, { color: day.isToday ? palette.blue : palette.muted }]}>{day.name[0]}</Text>
          </View>)}
        </View>
        <View style={styles.dailyGoals}>
          <Text style={styles.dailyStatus}>Passed lessons {study.grammarCount} / {study.targets.grammar}</Text>
          <Text style={styles.dailyStatus}>Cards reviewed {study.reviewedCount} / {study.targets.cards}</Text>
          <Text style={styles.dailyStatus}>Translation practices {study.translationCount} / {study.targets.translations}</Text>
        </View>
        {study.grammarDone && study.reviewDone && study.translationDone && <Text style={[styles.dailyStatus, styles.dailyComplete]}>Daily goal complete</Text>}
      </Pressable>

      <View style={styles.reviewSection}>
        <View style={styles.reviewHeading}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>Review Words</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Open queue" onPress={onReview}><Text style={styles.queueLabel}>Open queue</Text></Pressable>
        </View>
        <View style={styles.reviewCard}>
          <View style={styles.reviewRow}>
            <View style={styles.iconTile}>
              <Icon source={icons.cards} width={17.88} height={15.12} />
            </View>
            <Text style={styles.reviewTitle}>{dueCount === undefined ? 'Flashcard review' : `${dueCount} ${dueCount === 1 ? 'word' : 'words'} due today`}</Text>
          </View>

          <Text style={styles.reviewNote}>{dueCount === 0
            ? 'Review learned cards when nothing is due.'
            : 'Includes cards from previous days.'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Review flashcards" onPress={onStartReview} style={styles.reviewButton}>
            <View style={styles.buttonIcon}><Icon source={icons.reviewButton} width={14.62} height={12.38} /></View>
            <Text style={styles.reviewButtonLabel}>Review flashcards</Text>
          </Pressable>
        </View>
      </View>
      {vocabularyMastery && <Pressable accessibilityRole="button" accessibilityLabel="Open Words statistics"
        onPress={onVocabularyStatistics} style={({ pressed }) => [styles.reviewCard, styles.gardenCard, pressed && { opacity: 0.76 }]}>
        <View style={styles.reviewHeading}>
          <Text style={styles.sectionLabel}>Vocabulary garden</Text>
          <Text style={styles.queueLabel}>{wordTotal.toLocaleString('en')} {wordTotal === 1 ? 'word' : 'words'} ›</Text>
        </View>
        {wordTotal > 0 ? <VocabularyGarden counts={vocabularyMastery} compact /> : <Text style={styles.reviewNote}>Add words to start your garden.</Text>}
      </Pressable>}
    </ScrollView>
    <BottomNavigation onReview={onReview} onLibrary={onLibrary} onProfile={onProfile} />
    <Pressable accessibilityRole="button" accessibilityLabel="Add vocabulary cards" onPress={onCapture}
      style={({ pressed }) => [styles.capture, { bottom: insets.bottom + 81 }, pressed && { opacity: 0.8 }]}>
      <Text style={styles.plus}>+</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 88 },
  header: { height: 41, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greeting: { justifyContent: 'center', gap: 2 },
  greetingLabel: { ...font, color: palette.muted, fontSize: 12, lineHeight: 15, includeFontPadding: false },
  name: { ...font, color: palette.text, fontSize: 20, lineHeight: 24, fontWeight: '700', includeFontPadding: false },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streak: { width: 108, height: 30, borderRadius: 15, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.white, flexDirection: 'row', alignItems: 'center', paddingLeft: 11, gap: 6 },
  streakLabel: { ...font, color: palette.text, fontSize: 12, lineHeight: 15, includeFontPadding: false },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.softBlue, alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { ...font, color: palette.blueText, fontSize: 13, lineHeight: 16, fontWeight: '700', includeFontPadding: false },
  sessionCard: { backgroundColor: palette.blue, borderRadius: 24, padding: 20, minHeight: 187, boxShadow: '0px 12px 24px 0px rgba(37, 99, 235, 0.2)', marginBottom: 16 },
  sessionBadge: { width: 142, height: 26, alignSelf: 'flex-start', borderRadius: 13, backgroundColor: '#FFFFFF2B', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 },
  smallIcon: { width: 13, height: 13, alignItems: 'center', justifyContent: 'center' },
  buttonIcon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { ...font, color: palette.white, fontSize: 11, lineHeight: 13, letterSpacing: 0.4, includeFontPadding: false },
  sessionTitleBlock: { marginTop: 14, minHeight: 45, justifyContent: 'space-between' },
  sessionTitle: { ...font, color: palette.white, fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.3, includeFontPadding: false },
  sessionSubtitle: { ...font, color: palette.blueLight, fontSize: 13, lineHeight: 16, includeFontPadding: false },
  startButton: { marginTop: 14, minHeight: 48, backgroundColor: palette.white, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  startLabel: { ...font, color: palette.blue, fontSize: 15, lineHeight: 18, includeFontPadding: false },
  weekCard: { backgroundColor: palette.white, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 13, minHeight: 101 },
  weekHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { ...font, color: palette.text, fontSize: 14, lineHeight: 17, includeFontPadding: false },
  dailyGoals: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  dailyStatus: { ...font, color: palette.muted, fontSize: 12, lineHeight: 16 },
  dailyComplete: { color: palette.green, marginTop: 4 },
  weekCount: { ...font, color: palette.muted, fontSize: 12, lineHeight: 15, includeFontPadding: false },
  days: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 30, alignItems: 'center', gap: 4 },
  dayCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  completedDay: { backgroundColor: palette.blue },
  currentDay: { backgroundColor: palette.softBlue, borderWidth: 1.5, borderColor: palette.blue },
  futureDay: { backgroundColor: '#F1F3F6' },
  dayInitial: { ...font, fontSize: 11, lineHeight: 13, includeFontPadding: false },
  dayLabel: { ...font, fontSize: 10, lineHeight: 12, fontWeight: '500', includeFontPadding: false },
  gardenCard: { marginTop: 16 },
  reviewSection: { marginTop: 16 },
  reviewHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 17, marginBottom: 16 },
  queueLabel: { ...font, color: palette.blue, fontSize: 12, lineHeight: 15, fontWeight: '500', includeFontPadding: false },
  reviewCard: { borderWidth: 1, borderColor: palette.border, borderRadius: 20, backgroundColor: palette.white, padding: 15, minHeight: 174 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.greenLight, alignItems: 'center', justifyContent: 'center' },
  reviewTitle: { ...font, color: palette.text, fontSize: 15, lineHeight: 18, includeFontPadding: false },
  reviewNote: { ...font, color: palette.muted, marginTop: 12, fontSize: 12, lineHeight: 16 },
  reviewButton: { marginTop: 12, minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: '#B9D2FB', backgroundColor: palette.softBlue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  reviewButtonLabel: { ...font, color: palette.blueText, fontSize: 15, lineHeight: 18, includeFontPadding: false },
  capture: { position: 'absolute', right: 20, width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center', backgroundColor: palette.blue, elevation: 4 },
  plus: { color: palette.white, fontSize: 34, lineHeight: 38, includeFontPadding: false },
  navigation: { backgroundColor: palette.white, borderTopWidth: 1, borderColor: palette.border },
  navigationItems: { height: 65, paddingHorizontal: 36, flexDirection: 'row', justifyContent: 'space-between' },
  navigationItem: { width: 56, paddingTop: 9, alignItems: 'center', gap: 3 },
  navigationIcon: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center' },
  navigationLabel: { ...font, fontSize: 10, lineHeight: 12, includeFontPadding: false },
});
