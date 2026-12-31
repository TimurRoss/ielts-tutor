import { render, screen } from '@testing-library/react-native';
import Statistics from '../app/statistics';
import { getVocabularyMastery } from '../src/vocabulary-mastery-db';

jest.mock('expo-router', () => ({
  useRouter: () => ({ setParams: jest.fn() }),
  useLocalSearchParams: () => ({ tab: 'words' }),
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'database' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../src/vocabulary-mastery-db', () => ({ getVocabularyMastery: jest.fn() }));

test('the Words link opens mastery counts and percentages', async () => {
  jest.mocked(getVocabularyMastery).mockResolvedValue({ remembered: 13, review: 3, newOrWeak: 4 });
  await render(<Statistics />);
  expect(screen.getByRole('tab', { name: 'Words', selected: true })).toBeTruthy();
  expect(await screen.findByText('20 words')).toBeTruthy();
  expect(screen.getByText('Well remembered')).toBeTruthy();
  expect(screen.getByText('13 words')).toBeTruthy();
  expect(screen.getByText('65%')).toBeTruthy();
  expect(screen.getByText('15%')).toBeTruthy();
  expect(screen.getByText('20%')).toBeTruthy();
});
