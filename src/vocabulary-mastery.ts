export const masteryStages = [
  { key: 'remembered', label: 'Well remembered' },
  { key: 'review', label: 'Needs review' },
  { key: 'newOrWeak', label: 'New or weak' },
] as const;

export type MasteryStage = typeof masteryStages[number]['key'];
export type VocabularyMastery = Record<MasteryStage, number>;

export function totalVocabularyCards(counts: VocabularyMastery) {
  return masteryStages.reduce((sum, { key }) => sum + counts[key], 0);
}

const flowerCount = 100;
const flowerOrder = (() => {
  const positions = Array.from({ length: flowerCount }, (_, index) => index);
  let seed = 82643;
  for (let index = positions.length - 1; index > 0; index -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const other = Math.floor(seed / 0x100000000 * (index + 1));
    [positions[index], positions[other]] = [positions[other], positions[index]];
  }
  return positions;
})();

export function vocabularyGarden(counts: VocabularyMastery): MasteryStage[] {
  const total = totalVocabularyCards(counts);
  if (!total) return [];

  const shares = masteryStages.map(({ key }, order) => ({
    key, order,
    flowers: Math.floor(counts[key] * flowerCount / total),
    remainder: counts[key] * flowerCount % total,
  }));
  const unassigned = flowerCount - shares.reduce((sum, share) => sum + share.flowers, 0);
  const priority = [...shares].sort((a, b) => b.remainder - a.remainder || a.order - b.order);
  for (const share of priority.slice(0, unassigned)) share.flowers += 1;
  const groups = shares.flatMap(share => Array<MasteryStage>(share.flowers).fill(share.key));
  return flowerOrder.map(index => groups[index]);
}
