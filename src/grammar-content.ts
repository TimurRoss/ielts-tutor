import type { TranslationExercise } from './arena';
import type { ImageSourcePropType } from 'react-native';
import type { Difficulty, GrammarExercise } from './grammar';

export type GrammarLesson = {
  id: string;
  title: string;
  summary: string;
  markdown: string;
  images: Record<string, ImageSourcePropType>;
  exercises: Record<Difficulty, GrammarExercise[]>;
  reviewExercises: Record<Difficulty, GrammarExercise[]>;
  translations?: Record<Difficulty, TranslationExercise[]>;
};

export const grammarLessons: GrammarLesson[] = [
  {
    id: 'present-perfect-vs-past-simple',
    title: 'Present Perfect vs Past Simple',
    summary: '',
    markdown: require('../lessons/present-perfect-vs-past-simple/lesson.md'),
    images: { 'assets/tense-timeline.png': require('../lessons/present-perfect-vs-past-simple/assets/tense-timeline.png') },
    exercises: require('../lessons/present-perfect-vs-past-simple/exercises.json'),
    reviewExercises: require('../lessons/present-perfect-vs-past-simple/review-exercises.json'),
    translations: require('../lessons/present-perfect-vs-past-simple/translation-exercises.json'),
  },
  {
    id: 'conditionals',
    title: 'Conditionals',
    summary: 'Describe likely outcomes, imagined situations and unreal past events.',
    markdown: require('../lessons/conditionals/lesson.md'),
    images: {},
    exercises: require('../lessons/conditionals/exercises.json'),
    reviewExercises: require('../lessons/conditionals/review-exercises.json'),
    translations: require('../lessons/conditionals/translation-exercises.json'),
  },
  {
    id: 'relative-clauses',
    title: 'Relative Clauses',
    summary: 'Identify what you mean and add detail with the right punctuation.',
    markdown: require('../lessons/relative-clauses/lesson.md'),
    images: {},
    exercises: require('../lessons/relative-clauses/exercises.json'),
    reviewExercises: require('../lessons/relative-clauses/review-exercises.json'),
    translations: require('../lessons/relative-clauses/translation-exercises.json'),
  },
  {
    id: 'past-narrative-and-habits',
    title: 'Past Narrative and Habits',
    summary: 'Tell a past story and describe habits and states that have changed.',
    markdown: require('../lessons/past-narrative-and-habits/lesson.md'),
    images: {},
    exercises: require('../lessons/past-narrative-and-habits/exercises.json'),
    reviewExercises: require('../lessons/past-narrative-and-habits/review-exercises.json'),
    translations: require('../lessons/past-narrative-and-habits/translation-exercises.json'),
  },
  {
    id: 'future-forms',
    title: 'Future Forms',
    summary: 'Choose a form for a decision, a plan, or a future time reference.',
    markdown: require('../lessons/future-forms/lesson.md'),
    images: {},
    exercises: require('../lessons/future-forms/exercises.json'),
    reviewExercises: require('../lessons/future-forms/review-exercises.json'),
    translations: require('../lessons/future-forms/translation-exercises.json'),
  },
  {
    id: 'modals',
    title: 'Modals',
    summary: 'Talk about rules, permission, and what the evidence suggests.',
    markdown: require('../lessons/modals/lesson.md'),
    images: {},
    exercises: require('../lessons/modals/exercises.json'),
    reviewExercises: require('../lessons/modals/review-exercises.json'),
    translations: require('../lessons/modals/translation-exercises.json'),
  },
  {
    id: 'passives',
    title: 'Passives',
    summary: 'Describe actions and processes with the focus on what happens.',
    markdown: require('../lessons/passives/lesson.md'),
    images: {},
    exercises: require('../lessons/passives/exercises.json'),
    reviewExercises: require('../lessons/passives/review-exercises.json'),
    translations: require('../lessons/passives/translation-exercises.json'),
  },
  {
    id: 'reported-speech',
    title: 'Reported Speech',
    summary: 'Report what someone said or asked and make the context clear.',
    markdown: require('../lessons/reported-speech/lesson.md'),
    images: {},
    exercises: require('../lessons/reported-speech/exercises.json'),
    reviewExercises: require('../lessons/reported-speech/review-exercises.json'),
    translations: require('../lessons/reported-speech/translation-exercises.json'),
  },
  {
    id: 'comparison-and-contrast',
    title: 'Comparison and Contrast',
    summary: 'Compare results, describe degrees of difference, and connect contrasting ideas.',
    markdown: require('../lessons/comparison-and-contrast/lesson.md'),
    images: {},
    exercises: require('../lessons/comparison-and-contrast/exercises.json'),
    reviewExercises: require('../lessons/comparison-and-contrast/review-exercises.json'),
    translations: require('../lessons/comparison-and-contrast/translation-exercises.json'),
  },
];

export function getGrammarLesson(topicId: string) {
  return grammarLessons.find(lesson => lesson.id === topicId);
}
