import { lstat, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseCards } from '../src/card-import.ts';
import { topics } from '../src/topics.ts';

const manifestPath = process.argv[2];
if (!manifestPath) throw new Error('Usage: node scripts/prepare-quizlet-starter.mjs PATH_TO_MANIFEST');

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (!Array.isArray(manifest) || !manifest.length) throw new Error('The manifest must list at least one set.');
const exportDirectory = dirname(resolve(manifestPath));
const topicIds = new Set(topics.map(topic => topic.id));
const seenIds = new Set();
const sets = [];

for (const input of manifest) {
  const { id, topicId, file } = input ?? {};
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/u.test(id) || seenIds.has(id)) {
    throw new Error('Each set must have a unique lowercase ID.');
  }
  if (!topicIds.has(topicId)) throw new Error(`${id}: unknown vocabulary topic.`);
  if (typeof file !== 'string' || !/^[^/\\]+\.(?:txt|tsv)$/iu.test(file)) {
    throw new Error(`${id}: use a TXT or TSV filename next to the manifest.`);
  }
  const exportPath = join(exportDirectory, file);
  if (!(await lstat(exportPath)).isFile()) throw new Error(`${file}: use a regular text file.`);
  const inputText = (await readFile(exportPath, 'utf8')).replace(/^\uFEFF/u, '');
  const parsed = parseCards(inputText, '\\t', '\\n');
  const errors = parsed.entries.filter(entry => !entry.card);
  if (errors.length) {
    throw new Error(`${file}: ${errors.map(entry => `row ${entry.number}: ${entry.error}`).join(' ')}`);
  }
  if (!parsed.entries.length) throw new Error(`${file}: the export is empty.`);
  sets.push({ id, topicId, cards: parsed.entries.map(entry => entry.card) });
  seenIds.add(id);
}

console.log(JSON.stringify(sets, null, 2));
