import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Review from '../app/review';
import { defaultVocabularyReviewSettings } from '../src/review';
import {
  getVocabularyReviewSettings, listDueVocabularyCards, listQuickVocabularyCards,
  recordQuickVocabularyReview, recordVocabularyReview, saveVocabularyReviewSettings,
} from '../src/vocabulary-db';

let mockStartParameter: string | undefined;

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({ start: mockStartParameter }),
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'database' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../src/home', () => ({ BottomNavigation: () => null }));
jest.mock('../src/vocabulary-db', () => ({
  getVocabularyReviewSettings: jest.fn(), saveVocabularyReviewSettings: jest.fn(),
  listDueVocabularyCards: jest.fn(), listQuickVocabularyCards: jest.fn(),
  recordQuickVocabularyReview: jest.fn(), recordVocabularyReview: jest.fn(),
}));

const card = { id: 1, topicId: 'education', term: 'habit', definition: 'A regular practice', dueOn: '2026-01-01', reviewLevel: 3 };
const settings = jest.mocked(getVocabularyReviewSettings);
const due = jest.mocked(listDueVocabularyCards);
const quick = jest.mocked(listQuickVocabularyCards);
const save = jest.mocked(recordVocabularyReview);

beforeEach(() => {
  jest.clearAllMocks();
  mockStartParameter = undefined;
  settings.mockResolvedValue({ ...defaultVocabularyReviewSettings });
  due.mockResolvedValue([card]);
  quick.mockResolvedValue([]);
  save.mockResolvedValue(undefined);
  jest.mocked(recordQuickVocabularyReview).mockResolvedValue(undefined);
  jest.mocked(saveVocabularyReviewSettings).mockResolvedValue(undefined);
});

test('saves settings explicitly and uses the saved mode for the session', async () => {
  await render(<Review />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Review settings' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Written' }));
  expect(saveVocabularyReviewSettings).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(saveVocabularyReviewSettings).toHaveBeenCalledWith('database', {
    ...defaultVocabularyReviewSettings, mode: 'written',
  }));
  await fireEvent.press(await screen.findByRole('button', { name: /Start review/ }));
  expect(screen.getByLabelText('Your answer')).toBeTruthy();
});

test('starts once with loaded settings and overrides an incorrect written answer', async () => {
  mockStartParameter = '1';
  settings.mockResolvedValue({ mode: 'written', direction: 'mixed', answerMode: 'strict' });
  await render(<Review />);
  await fireEvent.changeText(await screen.findByLabelText('Your answer'), 'habbit');
  await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
  expect(screen.getByText('habit')).toBeTruthy();
  expect(screen.getByText('habbit')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'I got it right' }));
  expect(save).toHaveBeenCalledWith('database', 1, true, expect.any(Date), [1], undefined);
  expect(await screen.findByText('Session complete')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Review Words' }));
  expect(await screen.findByRole('button', { name: /Start review/ })).toBeTruthy();
  expect(screen.queryByLabelText('Your answer')).toBeNull();
});

test('keeps the answer and allows retry when a quick review save fails', async () => {
  mockStartParameter = '1';
  due.mockResolvedValue([]);
  quick.mockResolvedValue([card]);
  settings.mockResolvedValue({ mode: 'written', direction: 'term-first', answerMode: 'strict' });
  const record = jest.mocked(recordQuickVocabularyReview);
  record.mockRejectedValueOnce(new Error('Unavailable'));
  await render(<Review />);
  await fireEvent.changeText(await screen.findByLabelText('Your answer'), 'wrong');
  await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText('Could not save your review. Please try again.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText('Session complete')).toBeTruthy();
  expect(record.mock.calls[0][5]).toEqual(record.mock.calls[1][5]);
  expect(record.mock.calls[1][5]).toMatchObject({ answer: 'wrong', correction: 'habit' });
});
