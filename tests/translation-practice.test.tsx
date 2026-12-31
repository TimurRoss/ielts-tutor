import { fireEvent, render, screen } from '@testing-library/react-native';
import type { TranslationExercise } from '../src/arena';
import { scoreTranslation, selectTranslationQuestions } from '../src/translation-practice';
import { TranslationPracticeSetup } from '../src/translation-practice-setup';

const pools: Record<'medium' | 'hard', TranslationExercise[]>[] = [
  require('../lessons/present-perfect-vs-past-simple/translation-exercises.json'),
  require('../lessons/conditionals/translation-exercises.json'),
  require('../lessons/relative-clauses/translation-exercises.json'),
  require('../lessons/past-narrative-and-habits/translation-exercises.json'),
  require('../lessons/future-forms/translation-exercises.json'),
  require('../lessons/modals/translation-exercises.json'),
  require('../lessons/passives/translation-exercises.json'),
  require('../lessons/reported-speech/translation-exercises.json'),
  require('../lessons/comparison-and-contrast/translation-exercises.json'),
];

test('picks up to ten distinct exercises from every difficulty without modifying the pool', () => {
  const usedIds = new Set<string>();
  for (const pool of pools) {
    for (const exercises of Object.values(pool)) {
      const originalIds = exercises.map(exercise => exercise.id);
      expect(exercises).toHaveLength(10);
      expect(new Set(exercises.map(exercise => exercise.source)).size).toBe(10);
      expect(exercises.every(exercise => !!exercise.hint?.trim() && exercise.references.length > 0 && !!exercise.targetGrammar.trim())).toBe(true);
      for (const id of originalIds) {
        expect(usedIds.has(id)).toBe(false);
        usedIds.add(id);
      }
      const selected = selectTranslationQuestions(exercises, 10);
      expect(new Set(selected.map(exercise => exercise.id)).size).toBe(10);
      expect(selectTranslationQuestions(exercises, 5)).toHaveLength(5);
      expect(exercises.map(exercise => exercise.id)).toEqual(originalIds);
    }
  }
});

test('setup defaults to five questions with both hints disabled', async () => {
  const onStart = jest.fn();
  await render(<TranslationPracticeSetup maxQuestions={10} onCancel={jest.fn()} onStart={onStart} />);
  expect(screen.getByRole('adjustable', { name: 'Number of questions', value: { min: 3, max: 10, now: 5 } })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
  expect(onStart).toHaveBeenCalledWith(5, { showTarget: false, showHint: false });
});

test('setup passes separate settings and clamps an adjustable slider to its bounds', async () => {
  const onStart = jest.fn();
  await render(<TranslationPracticeSetup maxQuestions={10} onCancel={jest.fn()} onStart={onStart} />);
  await fireEvent(screen.getByRole('switch', { name: 'Show translation hints' }), 'valueChange', true);
  const slider = screen.getByRole('adjustable');
  for (let step = 0; step < 3; step += 1) {
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
  expect(onStart).toHaveBeenLastCalledWith(3, { showTarget: false, showHint: true });
  await fireEvent(screen.getByRole('switch', { name: 'Show target grammar' }), 'valueChange', true);
  for (let step = 0; step < 8; step += 1) {
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
  expect(onStart).toHaveBeenLastCalledWith(10, { showTarget: true, showHint: true });
});

test('a minor issue outside the target grammar only reduces the other grammar score', () => {
  expect(scoreTranslation({ meaning: 'met', grammar: 'met', english: 'minor issues', vocabulary: 'natural', feedback: '', correction: '' }))
    .toEqual({ meaning: 2, grammar: 2, english: 1, vocabulary: 2, total: 7 });
});
