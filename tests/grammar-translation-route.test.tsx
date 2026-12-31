import { fireEvent, render, screen } from '@testing-library/react-native';
import GrammarTranslationRoute from '../app/grammar-translation/[topicId]';
import { saveTranslationPractice } from '../src/study-progress-db';

jest.mock('expo-router', () => ({
  useRouter: () => ({ canGoBack: () => true, back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({ topicId: 'sample-topic', difficulty: 'medium' }),
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('../src/use-vocabulary-query', () => ({ useVocabularyQuery: () => ({ data: true }) }));
jest.mock('../src/grammar-db', () => ({ listGrammarSyllabus: jest.fn() }));
jest.mock('../src/study-progress-db', () => ({ saveTranslationPractice: jest.fn() }));
jest.mock('../src/arena-settings-store', () => ({ loadArenaSettings: async () => ({ key: 'test-key', model: 'test' }) }));
jest.mock('../src/grammar-content', () => ({
  getGrammarLesson: () => ({ id: 'sample-topic', title: 'Sample topic', translations: {
    medium: Array.from({ length: 10 }, (_, index) => ({ id: `question-${index}`, source: `Source ${index}`,
      targetGrammar: 'Past simple', hint: 'A finished time', references: ['This is a reference.'] })),
  } }),
}));

afterEach(() => jest.restoreAllMocks());

test('records a completed five-question practice once after a retryable save, with an aggregate score', async () => {
  const save = jest.mocked(saveTranslationPractice).mockReset()
    .mockRejectedValueOnce(new Error('Database temporarily busy')).mockResolvedValueOnce(undefined);
  const result = { meaning: 'met', grammar: 'met', english: 'minor issues', vocabulary: 'natural',
    feedback: 'Check the article.', correction: 'A valid translation.' };
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(result) } }] })));

  await render(<GrammarTranslationRoute />);
  await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
  expect(screen.queryByText(/Target grammar:/u)).toBeNull();
  for (let question = 1; question <= 5; question += 1) {
    expect(screen.getByText(`${question} of 5 · Translation practice`)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your English translation'), 'My English translation.');
    await fireEvent.press(screen.getByRole('button', { name: 'Check translation' }));
    expect(await screen.findByText('Translation score: 7/8')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: question < 5 ? 'Next translation' : 'Finish session' }));
  }
  expect(await screen.findByText('Could not save this session. Try again to finish.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
  expect(await screen.findByText('35/40')).toBeTruthy();
  expect(save).toHaveBeenCalledTimes(2);
  const saved = save.mock.calls[0][1];
  expect(saved).toMatchObject({ id: expect.any(String), questionCount: 5 });
  expect(saved.mistakes).toHaveLength(5);
  expect(new Set(saved.mistakes.map(mistake => mistake.id)).size).toBe(5);
  expect(saved.mistakes[0]).toMatchObject({ kind: 'translation', answer: 'My English translation.', correction: result.correction });
  expect(save.mock.calls[1][1]).toEqual(save.mock.calls[0][1]);
});
