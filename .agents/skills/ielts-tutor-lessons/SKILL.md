---
name: ielts-tutor-lessons
description: Author, revise, or review IELTS Tutor grammar lessons and their exercises for the app. Use for lesson drafts, examples, follow-up practice, and requests to review how a lesson reads on a phone.
---

# IELTS Tutor Lessons

Read `lessons/README.md` for the file format and look at the closest existing topic before authoring. Use the grammar topic, learner level, and priorities in the request. When working on a change to the shared lesson format, use `lessons/present-perfect-vs-past-simple/` as the pilot unless another topic is specified.

## Write for a phone

- Write original explanations, examples, and exercises in English. Use Russian for the source text in Russian-to-English translation practice. Write the target grammar, reference translations, and feedback guidance in English.
- Build the lesson around a single useful distinction or construction. Explain when to use it, show its form, and contrast examples where the choice changes the meaning. Put IELTS applications under `## Apply it in IELTS` so the app renders them in the Examples step.
- Give Theory one teaching point per page. Choose page boundaries with `<!-- page -->` and put Hard-only theory or examples in `<!-- hard -->` blocks. Use the copyable template linked from `lessons/README.md`.
- Use short paragraphs, plain vocabulary, numbered decision steps, and narrow tables. Use an individual labeled example block for each sentence and put the comparison below the blocks. Follow the Markdown conventions in `lessons/README.md`.
- When a graph or diagram helps explain a rule, use a local PNG with readable labels and meaningful alt text. Prefer portrait assets and preview them at phone width and in the full-screen viewer.
- Plan Medium around a limited set of core uses. Teach those uses in plain language. For Hard, include the core uses and explicitly teach the additional conditions, exceptions, or cases before testing them.

## Write and verify practice

### Scored tests and follow-up practice

Use `exercises.json` for the topic test and `review-exercises.json` for follow-up practice and quick recap. Give each question a stable `id`, a `prompt`, an `answer`, and an `explanation` that identifies the clue and gives the learner a rule they can reuse.

- **Multiple choice.** Ask the learner to choose the form, sentence, or correction that fits the context. Include exactly one defensible answer in `options`, and copy that option verbatim into `answer`. Use distractors based on common mistakes. Example: “Which sentence fits a finished period ending in 2022?”
- **Fill in the gap.** Ask for a specific word or short phrase. Provide enough context to constrain the answer, and list acceptable alternatives in `alternatives`. Example: “I ___ my keys yesterday.” Supply `lost` as the answer and `lose` as the `cue` if the learner should transform that verb. Use `cue` for the supplied word or phrase so the app can highlight it.
- **Constrained rewrite or correction.** Use the same short-answer format when the prompt fixes the wording closely enough to list acceptable answers. For example, “Make this sentence negative without changing any other information: ‘She called yesterday.’” Accept “She did not call yesterday.” and “She didn't call yesterday.” as well as versions without final punctuation. Use a gap or multiple choice if a rewrite would admit many valid phrasings.

Write 15–30 scored questions per difficulty and three two-question follow-up sets per difficulty. Map each item to material taught in that mode. Include items that check the additional material taught in Hard. Check that every short-answer variant you intend to accept is covered by `answer` or `alternatives`.

### Open-answer translation practice

- Put Russian-to-English translation tasks in `translation-exercises.json`, grouped into `medium` and `hard`. Each task has a stable `id`, a Russian `source`, an English `targetGrammar` label, and a `references` array with one or more valid English translations. See `lessons/present-perfect-vs-past-simple/translation-exercises.json` for examples.
- Write short, natural source text with context that makes the intended construction clear. Medium can practice one core use per task. Hard can combine uses already taught in the lesson, such as introducing a life experience and following it with a dated example.
- Include references that represent legitimate variation. Arena evaluates preservation of meaning, use of the target grammar, and correctness and naturalness of English separately. Allow equivalent wording and regional variants. A minor error outside the target construction belongs in the English feedback when meaning and target grammar remain clear.
- Keep translation in unscored practice. Keep other open formats, such as free writing or unrestricted rewrites, in draft until the app supports grading them.
- For a new or revised format, author or revise one pilot first. Review the rendered Theory, Examples, Practice, and Feedback screens on a phone or emulator, then incorporate the user's feedback before applying the format across topics. Report what you checked and any rendering you could not verify.
- The Tutor owns lesson materials. The main agent coordinates app registration and release verification when requested.
