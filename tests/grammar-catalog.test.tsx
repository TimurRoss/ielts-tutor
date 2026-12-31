import { render, screen, within } from '@testing-library/react-native';
import { GrammarCatalog } from '../src/grammar-catalog';
import { type GrammarTopicStatus } from '../src/grammar-db';
import { colors } from '../src/ui';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => null }));
jest.mock('../src/grammar-db', () => ({
  isGrammarTopicComplete: (topic: GrammarTopicStatus) => topic.mediumDone || topic.hardDone,
  listGrammarSyllabus: jest.fn(),
}));
jest.mock('../src/use-vocabulary-query', () => ({
  useVocabularyQuery: () => ({ data: [
    { id: 'tense', title: 'Present Perfect vs Past Simple', mediumDone: true, testResult: { percent: 86, passed: true } },
    { id: 'conditionals', title: 'Conditionals', mediumDone: false, testResult: { percent: 0, passed: false } },
    { id: 'relative', title: 'Relative Clauses', mediumDone: false, testResult: null },
  ] }),
}));

test('shows only colored percentages for completed attempts, including zero', async () => {
  await render(<GrammarCatalog search="" />);
  const passed = screen.getByRole('button', { name: 'Present Perfect vs Past Simple, completed, test passed, 86%' });
  expect(within(passed).getByText('86%')).toHaveStyle({ backgroundColor: '#08795B' });
  const failed = screen.getByRole('button', { name: 'Conditionals, next, test not passed, 0%' });
  expect(within(failed).getByText('0%')).toHaveStyle({ backgroundColor: colors.error });
  const unattempted = screen.getByRole('button', { name: 'Relative Clauses, locked' });
  expect(within(unattempted).queryByText(/%/u)).toBeNull();
  for (const label of ['COMPLETED', 'NEXT', 'LOCKED']) expect(screen.queryByText(label)).toBeNull();
});
