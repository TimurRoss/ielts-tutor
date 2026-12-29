export type StreakTargets = { grammar: number; cards: number };
export type ScheduledStreakTargets = StreakTargets & { effectiveOn: string };

export const defaultStreakTargets: StreakTargets = { grammar: 1, cards: 1 };

export function parseStreakTarget(value: string) {
  const text = value.trim();
  if (!/^\d+$/u.test(text)) return null;
  const count = Number(text);
  return Number.isSafeInteger(count) && count > 0 ? count : null;
}

export function sameStreakTargets(first: StreakTargets, second: StreakTargets) {
  return first.grammar === second.grammar && first.cards === second.cards;
}

export function activeStreakTargets(history: ScheduledStreakTargets[], day: string) {
  let active = defaultStreakTargets;
  for (const target of history) {
    if (target.effectiveOn > day) break;
    active = target;
  }
  return active;
}
