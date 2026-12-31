import { askArenaExplanation, assessTranslation, defaultArenaModel, parseTranslationResult } from '../src/arena';

const assessment = {
  meaning: 'met', grammar: 'met', english: 'minor issues', vocabulary: 'natural',
  feedback: 'The tense is correct. Add a period.', correction: 'We have lived here since 2021.',
};
const settings = { key: 'test-key', model: defaultArenaModel };

afterEach(() => jest.restoreAllMocks());

test('accepts separate criterion results and preserves credit for the target grammar', () => {
  expect(parseTranslationResult(`\`\`\`json\n${JSON.stringify(assessment)}\n\`\`\``)).toEqual(assessment);
});

test.each(['not JSON', '{}', JSON.stringify({ ...assessment, grammar: 'close' }),
  JSON.stringify({ ...assessment, vocabulary: 'strong' }), JSON.stringify({ ...assessment, vocabulary: undefined }),
  JSON.stringify({ ...assessment, correction: '' })])('rejects an invalid assessment', text => {
  expect(() => parseTranslationResult(text)).toThrow('invalid assessment');
});

test('passes the configured model and learner translation to Arena and returns validated feedback', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(assessment) } }],
  })));
  const data = { learnerTranslation: 'We have lived here since 2021', referenceTranslations: ['We have been living here since 2021.'] };
  const selected = { ...settings, model: 'other/model' };
  await expect(assessTranslation(selected, data, new AbortController().signal)).resolves.toEqual(assessment);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe('https://api.arena.ai/v1/chat/completions');
  expect(JSON.parse(String(options?.body))).toMatchObject({
    model: selected.model, messages: [expect.any(Object), { role: 'user', content: JSON.stringify(data) }],
  });
});

test('surfaces an API rejection and an incomplete model result without producing a grade', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('', { status: 429 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '{}' } }] })));
  await expect(assessTranslation(settings, {}, new AbortController().signal)).rejects.toThrow('limiting requests');
  await expect(assessTranslation(settings, {}, new AbortController().signal)).rejects.toThrow('incomplete answer');
});

test('keeps a translation eligible for retry after a network error or invalid assessment', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('Network request failed'))
    .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: '{}' } }] })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(assessment) } }] })));
  const data = { learnerTranslation: 'We have lived here since 2021' };
  const signal = new AbortController().signal;

  await expect(assessTranslation(settings, data, signal)).rejects.toThrow('Could not read the Arena response');
  await expect(assessTranslation(settings, data, signal)).rejects.toThrow('invalid assessment');
  await expect(assessTranslation(settings, data, signal)).resolves.toEqual(assessment);
  for (const [, options] of fetcher.mock.calls) {
    expect(JSON.parse(String(options?.body)).messages[1].content).toBe(JSON.stringify(data));
  }
});

test('an explanation without a configured key does not make a request', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch');
  await expect(askArenaExplanation({ ...settings, key: '' }, {}, new AbortController().signal)).rejects.toThrow('Settings');
  expect(fetcher).not.toHaveBeenCalled();
});
