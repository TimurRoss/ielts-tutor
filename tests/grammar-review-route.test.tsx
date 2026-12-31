import { fireEvent, render, screen } from '@testing-library/react-native';
import GrammarReview from '../app/grammar-review';
import type { GrammarReviewBatch } from '../src/grammar-review';
import { loadDueGrammarReview, saveGrammarReview } from '../src/grammar-review-db';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'database' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../src/arena-settings-store', () => ({ loadArenaSettings: async () => ({ key: 'test', model: 'test' }) }));
jest.mock('../src/grammar-review-db', () => ({ loadDueGrammarReview: jest.fn(), saveGrammarReview: jest.fn() }));

const load = jest.mocked(loadDueGrammarReview);
const save = jest.mocked(saveGrammarReview);

beforeEach(() => {
  jest.spyOn(Math, 'random').mockReturnValue(0.99);
  save.mockReset().mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

function batch(topicId: string, count: number): GrammarReviewBatch {
  return {
    topic: { topicId, difficulty: 'medium', dueOn: '2026-12-31', step: 0 }, title: topicId,
    questions: Array.from({ length: count }, (_, index) => ({ type: 'grammar', exercise: {
      id: `${topicId}-${index}`, topicId, difficulty: 'medium', prompt: `${topicId} prompt ${index}`,
      answer: 'opened', explanation: 'Use the past simple.',
    } })),
  };
}

async function answerGrammar(answer: string, next = 'Continue') {
  await fireEvent.changeText(screen.getByLabelText('Your answer'), answer);
  await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
  await fireEvent.press(screen.getByRole('button', { name: next }));
}

test('saves each due topic only after all its questions, including missed answers', async () => {
  load.mockResolvedValue([batch('Tenses', 2), batch('Conditionals', 2)]);
  await render(<GrammarReview />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Start grammar review' }));
  expect(screen.getByText('Tenses prompt 0')).toBeTruthy();
  await answerGrammar('has opened');
  expect(screen.getByText('Conditionals prompt 0')).toBeTruthy();
  await answerGrammar('opened');
  expect(save).not.toHaveBeenCalled();
  expect(screen.getByText('Tenses prompt 1')).toBeTruthy();
  await answerGrammar('opened');
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0][3]).toMatchObject([{ correct: false, mistake: { answer: 'has opened' } }, { correct: true }]);
  expect(screen.getByText('Conditionals prompt 1')).toBeTruthy();
  await answerGrammar('opened', 'Finish session');
  expect(await screen.findByText('Grammar review complete')).toBeTruthy();
  expect(screen.getByText('3 of 4 correct')).toBeTruthy();
  expect(save).toHaveBeenCalledTimes(2);
});

test('keeps the current translation and answer, and saves nothing when Arena fails', async () => {
  const due = batch('Tenses', 1);
  due.questions.push({ type: 'translation', exercise: { id: 'translation-1', source: 'Source sentence',
    targetGrammar: 'Past simple', references: ['The shop opened.'] } });
  load.mockResolvedValue([due]);
  const fetcher = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
  await render(<GrammarReview />);
  expect(await screen.findByText('1 question · 1 topic')).toBeTruthy();
  await fireEvent(screen.getByRole('switch', { name: 'Include AI translations' }), 'valueChange', true);
  expect(screen.getByText('2 questions · 1 topic')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Start grammar review' }));
  await answerGrammar('opened');
  await fireEvent.changeText(screen.getByLabelText('Your English translation'), 'The shop opened.');
  await fireEvent.press(screen.getByRole('button', { name: 'Check translation' }));
  expect(await screen.findByText('Arena is temporarily unavailable. Try again.')).toBeTruthy();
  expect(screen.getByDisplayValue('The shop opened.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Finish session' })).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();
});
