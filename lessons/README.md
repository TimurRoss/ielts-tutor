# Grammar lesson format

Each topic uses an English, kebab-case folder name as its stable ID. Register the topic and any local media in `src/grammar-content.ts` to bundle them for offline use.

- `lesson.md` starts with the title. Use headings, paragraphs, lists, and inline emphasis. The `## Apply it in IELTS` heading starts the Examples step when it is present.
- `assets/` holds local diagrams or images. Place a Markdown image on its own line, using its relative path and meaningful alt text. Static PNG diagrams work offline.
- `exercises.json` contains the main practice. `review-exercises.json` contains later practice and recap questions. Both use `medium` and `hard` arrays. Supply six follow-up questions per level, in pairs for the three later practice sessions.
- Each exercise needs a stable `id`, a `prompt`, an `answer`, and an `explanation`. A multiple-choice exercise includes an `options` array containing its answer. A short gap exercise can include `alternatives` for valid equivalent answers.
- Use original examples and exercises. Keep authored content in English, except for Russian source sentences in translation practice.
- Optional `translation-exercises.json` contains standalone translation practice with `medium` and `hard` arrays. Keep ten distinct items in each level so sessions can draw three to ten without repeats. Standalone scores appear in practice feedback and are separate from the topic test. Give each entry a stable `id`, a Russian `source` sentence, an English `targetGrammar` label, a short English `hint`, and a nonempty English `references` array. Use the hint for a clue about the time, relationship, or wording. Keep the full English translation out of it. Include equivalent translations where useful. State any detail that changes the score, such as quantity or timing, explicitly in the source. Check that each reference preserves those details and demonstrates the requested construction. Register this file as `translations` in `src/grammar-content.ts`.

## Mobile lesson blocks

- Use ordinary Markdown pipe tables with a header and separator row. Keep tables narrow and cells short.
- Put each example on its own blockquote line using `> **Example:** Your sentence.` or `> **Example 1:** Your sentence.` Put the comparison or explanation in a separate paragraph.
- Prefer portrait images with labels readable on a phone. Keep reference captions short and reserve the top-right corner for the expand control.
- For a transformation question, set optional `cue` to the supplied word or phrase the learner must transform. The app displays it in a colored frame.

## Theory pages and difficulty

- Add a standalone `<!-- page -->` line wherever a new Theory page begins. With no separator, Theory is one page. Keep each page focused on one teaching point and give it a heading.
- Put Hard-only material between standalone `<!-- hard -->` and `<!-- /hard -->` lines. The app shows shared material in both modes and adds these blocks in Hard. For a Hard-only page, put the page separator inside the Hard block.
- Keep `## Apply it in IELTS` outside Hard blocks. It starts the single Examples screen. You can include Hard-only examples below it.
- Give each mode 15–30 scored questions. Map questions to what the learner saw at that difficulty. Quick recap stays separate from the test score.
- Use the [copyable lesson template](../docs/grammar-lesson-template.md) and the [pilot lesson](present-perfect-vs-past-simple/lesson.md) as a rendered-content example. Image alt text is also the visible caption.
