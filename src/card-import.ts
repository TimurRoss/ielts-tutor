export const defaultTermSeparator = ' - ';
export const defaultCardSeparator = '\\n';

export type CardText = { term: string; definition: string };
export type SavedCard = CardText & { id: number };
export type ImportEntry = {
  number: number;
  start: number;
  end: number;
  text: string;
} & ({ card: CardText; error?: never } | { card?: never; error: string });

export function normalizeLineEndings(text: string) {
  return text.replace(/\r\n?/g, '\n');
}

function decodeSeparator(input: string) {
  return normalizeLineEndings(input.replace(/\\([nt\\])/g, (_, char: string) => {
    if (char === 'n') return '\n';
    if (char === 't') return '\t';
    return '\\';
  }));
}

export function parseCards(text: string, termInput: string, cardInput: string) {
  const termSeparator = decodeSeparator(termInput);
  const cardSeparator = decodeSeparator(cardInput);
  const entries: ImportEntry[] = [];

  if (!termSeparator || !cardSeparator) {
    return { entries, error: 'Enter both separators.' };
  }
  if (termSeparator === cardSeparator) {
    return { entries, error: 'Use a different separator for each field.' };
  }
  if (!text.trim()) return { entries };

  let start = 0;
  const rows = normalizeLineEndings(text).split(cardSeparator);
  for (const [index, row] of rows.entries()) {
    const end = start + row.length;
    const location = { number: index + 1, start, end, text: row };
    start = end + cardSeparator.length;

    // A final separator is common in text exports.
    if (index === rows.length - 1 && !row.trim()) continue;

    const separatorIndex = row.indexOf(termSeparator);
    if (separatorIndex === -1) {
      entries.push({ ...location, error: row.trim() ? 'Missing term–definition separator.' : 'Missing term and definition.' });
      continue;
    }

    const term = row.slice(0, separatorIndex);
    const definition = row.slice(separatorIndex + termSeparator.length);
    if (!term.trim() || !definition.trim()) {
      const error = term.trim()
        ? 'Missing definition.'
        : definition.trim() ? 'Missing term.' : 'Missing term and definition.';
      entries.push({ ...location, error });
      continue;
    }
    entries.push({ ...location, card: { term, definition } });
  }
  return { entries };
}

type Match = CardText & ({ source: 'saved'; id: number } | { source: 'incoming'; id: number });

export function matchKey(card: Match) {
  return `${card.source}:${card.id}`;
}

export function termKey(term: string) {
  return term.trim().normalize('NFC').toLowerCase();
}

export function findMatchingCards(entries: ImportEntry[], saved: SavedCard[]) {
  const groups = new Map<string, Match[]>();
  for (const entry of entries) {
    if (!entry.card) continue;
    const key = termKey(entry.card.term);
    const match: Match = { ...entry.card, source: 'incoming', id: entry.number };
    const group = groups.get(key);
    if (group) group.push(match);
    else groups.set(key, [match]);
  }
  for (const card of saved) {
    groups.get(termKey(card.term))?.push({ ...card, source: 'saved' });
  }
  return Array.from(groups.entries())
    .filter(([, cards]) => cards.length > 1)
    .map(([key, cards]) => ({ key, cards }));
}

export function hasExactDuplicates(group: { cards: Match[] }, removed: ReadonlySet<string>) {
  const definitions = new Set<string>();
  for (const card of group.cards) {
    if (removed.has(matchKey(card))) continue;
    const definition = card.definition.trim().normalize('NFC');
    if (definitions.has(definition)) return true;
    definitions.add(definition);
  }
  return false;
}
