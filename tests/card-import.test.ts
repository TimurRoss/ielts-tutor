import {
  defaultCardSeparator, defaultTermSeparator, findMatchingCards, hasExactDuplicates,
  matchKey, parseCards,
} from '../src/card-import';

describe('parseCards', () => {
  test('uses the default separator once and preserves the original definition', () => {
    const definition = '\u0432\u044b\u0431\u043e\u0440 - \u043a\u043e\u043c\u043f\u0440\u043e\u043c\u0438\u0441\u0441';
    const result = parseCards(`trade-off - ${definition}\n`, defaultTermSeparator, defaultCardSeparator);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].card).toEqual({ term: 'trade-off', definition });
  });

  test('reads tabs and normalizes Windows and classic Mac line endings', () => {
    const result = parseCards('one\tfirst\r\ntwo\tsecond\rthree\tthird\n', '\\t', '\\n');
    expect(result.entries.map((entry) => entry.card?.term)).toEqual(['one', 'two', 'three']);
  });

  test('keeps multiline definitions when a custom card separator is used', () => {
    const result = parseCards('term=>first line\nsecond line||other=>definition', '=>', '||');
    expect(result.entries.map((entry) => entry.card?.definition)).toEqual(['first line\nsecond line', 'definition']);
  });

  test('finds missing fields and returns source locations for the highlighted entries', () => {
    const result = parseCards('ok - good\n - missing\nempty - \nno separator\n\nlast - valid', ' - ', '\\n');
    expect(result.entries.slice(1, 5).map(({ number, start, end, error }) => [number, start, end, error])).toEqual([
      [2, 10, 20, 'Missing term.'],
      [3, 21, 29, 'Missing definition.'],
      [4, 30, 42, 'Missing term–definition separator.'],
      [5, 43, 43, 'Missing term and definition.'],
    ]);
  });

  test('rejects empty or identical delimiters and accepts a space as a delimiter', () => {
    expect(parseCards('word definition', '', '\\n').error).toBeDefined();
    expect(parseCards('word definition', '\\n', '\n').error).toBeDefined();
    expect(parseCards('word definition', ' ', '\\n').entries[0].card?.term).toBe('word');
  });
});

test('matching terms can retain different definitions and resolve an exact duplicate', () => {
  const { entries } = parseCards('Bank - a financial company\nbank - edge of a river', ' - ', '\\n');
  const [group] = findMatchingCards(entries, [
    { id: 4, term: 'bank', definition: 'a financial company' },
    { id: 5, term: 'other', definition: 'different' },
  ]);
  expect(group.cards.map(matchKey)).toEqual(['incoming:1', 'incoming:2', 'saved:4']);
  expect(hasExactDuplicates(group, new Set())).toBe(true);
  expect(hasExactDuplicates(group, new Set(['incoming:1']))).toBe(false);
});
