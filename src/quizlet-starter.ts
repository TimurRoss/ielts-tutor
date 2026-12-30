import type { CardText } from './card-import';

export type QuizletStarterSet = { id: string; topicId: string; cards: CardText[] };

export const quizletStarterSets: ReadonlyArray<QuizletStarterSet> = [];
