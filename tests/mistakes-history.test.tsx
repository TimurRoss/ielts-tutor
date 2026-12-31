import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import MistakesHistory from '../app/mistakes-history';
import { clearStudyMistakes } from '../src/mistakes-db';
import { listStudyMistakes } from '../src/mistakes-history';

jest.mock('expo-router', () => ({ useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'database' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../src/mistakes-db', () => ({ clearStudyMistakes: jest.fn() }));
jest.mock('../src/mistakes-history', () => ({ listStudyMistakes: jest.fn() }));

afterEach(() => {
  jest.restoreAllMocks();
  jest.resetAllMocks();
});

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


test('clears all history only after confirmation and reloads the first page', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const clear = jest.mocked(clearStudyMistakes);
  const list = jest.mocked(listStudyMistakes);
  list.mockResolvedValue({ items: [], hasOlder: true });
  clear.mockImplementation(async () => { list.mockResolvedValue({ items: [], hasOlder: false }); });
  await render(<MistakesHistory />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Older mistakes' }));
  expect(list).toHaveBeenLastCalledWith('database', 'all', 1);
  await fireEvent.press(screen.getByRole('button', { name: 'Translation' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Clear history' }));
  expect(clear).not.toHaveBeenCalled();
  const buttons = alert.mock.lastCall?.[2];
  expect(buttons?.[0]).toMatchObject({ text: 'Cancel', style: 'cancel' });
  expect(buttons?.[1]).toMatchObject({ text: 'Clear history', style: 'destructive' });
  buttons?.[1]?.onPress?.();
  expect(await screen.findByText('No mistakes recorded yet.')).toBeTruthy();
  expect(clear).toHaveBeenCalledTimes(1);
  expect(list).toHaveBeenLastCalledWith('database', 'all', 0);
  expect(screen.queryByRole('button', { name: 'Older mistakes' })).toBeNull();
});

test('shows a clear failure and keeps the visible history', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.mocked(clearStudyMistakes).mockRejectedValue(new Error('Database busy'));
  jest.mocked(listStudyMistakes).mockResolvedValue({ items: [{
    id: 'review:1:word', day: '2027-01-01', kind: 'vocabulary', topic: null, difficulty: null,
    prompt: 'A fruit with yellow skin', answer: 'apple', correction: 'banana', feedback: null,
  }], hasOlder: false });
  await render(<MistakesHistory />);
  expect(await screen.findByText('banana')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear history' }));
  alert.mock.lastCall?.[2]?.[1]?.onPress?.();
  expect(await screen.findByText('Could not clear mistakes history. Try again.')).toBeTruthy();
  expect(screen.getByText('banana')).toBeTruthy();
});
