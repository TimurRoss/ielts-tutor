import { fireEvent, render, screen } from '@testing-library/react-native';
import MistakesHistory from '../app/mistakes-history';
import { listStudyMistakes } from '../src/mistakes-history';

jest.mock('expo-router', () => ({ useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'database' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../src/mistakes-history', () => ({ listStudyMistakes: jest.fn() }));

test('shows saved corrections and switches between mistake categories', async () => {
  const list = jest.mocked(listStudyMistakes);
  list.mockImplementation(async (_db, filter) => filter === 'all' ? { items: [{
    id: 'grammar:1:past:1', day: '2026-12-30', kind: 'grammar', topic: 'Past Simple', difficulty: 'medium',
    prompt: 'The school ___ in 2010.', answer: 'has opened', correction: 'opened', feedback: 'Use the past simple with a finished date.',
  }], hasOlder: true } : { items: [], hasOlder: false });
  await render(<MistakesHistory />);
  expect(await screen.findByText('The school ___ in 2010.')).toBeTruthy();
  expect(screen.getByText('has opened')).toBeTruthy();
  expect(screen.getByText('opened')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Older mistakes' }));
  expect(list).toHaveBeenLastCalledWith('database', 'all', 1);
  await fireEvent.press(screen.getByRole('button', { name: 'Vocabulary' }));
  expect(await screen.findByText('No vocabulary mistakes recorded yet.')).toBeTruthy();
  expect(list).toHaveBeenLastCalledWith('database', 'vocabulary', 0);
});
