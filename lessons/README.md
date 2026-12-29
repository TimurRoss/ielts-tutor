# Grammar lesson format

Each topic uses an English, kebab-case folder name as its stable ID. Register the topic and any local media in `src/grammar-content.ts` to bundle them for offline use.

- `lesson.md` starts with the title. Use headings, paragraphs, lists, and inline emphasis. The `## Apply it in IELTS` heading starts the Examples step when it is present.
- `assets/` holds local diagrams or images. Place a Markdown image on its own line, using its relative path and meaningful alt text. Static PNG diagrams work offline.
- `exercises.json` contains the main practice. `review-exercises.json` contains later practice and recap questions. Both use `medium` and `hard` arrays. Supply six follow-up questions per level, in pairs for the three later practice sessions.
- Each exercise needs a stable `id`, a `prompt`, an `answer`, and an `explanation`. A multiple-choice exercise includes an `options` array containing its answer. A short gap exercise can include `alternatives` for valid equivalent answers.
- Keep authored content in English. Use original examples and exercises.
