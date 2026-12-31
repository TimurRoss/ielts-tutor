import { fireEvent, render, screen } from '@testing-library/react-native';
import { GrammarTranslationQuestion } from '../src/grammar-translation-question';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../src/arena-settings-store', () => ({
  loadArenaSettings: async () => ({ key: 'test-key', model: 'chosen-model' }),
}));

afterEach(() => jest.restoreAllMocks());

test('a scored translation stops on an Arena failure and keeps the answer for retry', async () => {
  const assessment = {
    meaning: 'met', grammar: 'met', english: 'natural', vocabulary: 'natural',
    feedback: 'This describes a continuing situation.', correction: 'We have lived here since 2021.',
  };
  const fetcher = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(assessment) } }] })));
  const onContinue = jest.fn();
  const answer = 'We have been living here since 2021.';
  await render(<GrammarTranslationQuestion topic="Present Perfect vs Past Simple" level="medium"
    question={{ id: 'tense-tm2', source: 'Example source', targetGrammar: 'Present perfect', references: [assessment.correction] }}
    index={3} total={15} scored onContinue={onContinue} />);
  await fireEvent.changeText(screen.getByLabelText('Your English translation'), answer);
  await fireEvent.press(screen.getByRole('button', { name: 'Check translation' }));
  expect(await screen.findByText('Arena is temporarily unavailable. Try again.')).toBeTruthy();
  expect(screen.getByDisplayValue(answer)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  expect(onContinue).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Retry translation check' }));
  expect(await screen.findByText('1 point earned')).toBeTruthy();
  expect(onContinue).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(onContinue).toHaveBeenCalledTimes(1);
  expect(onContinue).toHaveBeenCalledWith(assessment, answer);
  for (const [, options] of fetcher.mock.calls) {
    const body = JSON.parse(String(options?.body));
    expect(body.model).toBe('chosen-model');
    expect(JSON.parse(body.messages[1].content).learnerTranslation).toBe(answer);
  }
});

test('shows only the enabled pre-answer clue during standalone practice', async () => {
  const question = { id: 'tense-tm2', source: 'Example source', targetGrammar: 'Present perfect',
    hint: 'The situation continues today.', references: ['We have lived here since 2021.'] };
  const props = { topic: 'Present Perfect vs Past Simple', level: 'medium' as const, question, index: 0, total: 5, onContinue: jest.fn() };
  const view = await render(<GrammarTranslationQuestion {...props} practiceHints={{ showHint: false, showTarget: false }} />);
  expect(screen.queryByText(/Target grammar:/u)).toBeNull();
  expect(screen.queryByText(/Hint:/u)).toBeNull();
  await view.rerender(<GrammarTranslationQuestion {...props} practiceHints={{ showHint: true, showTarget: false }} />);
  expect(screen.queryByText(/Target grammar:/u)).toBeNull();
  expect(screen.getByText('Hint: The situation continues today.')).toBeTruthy();
});
