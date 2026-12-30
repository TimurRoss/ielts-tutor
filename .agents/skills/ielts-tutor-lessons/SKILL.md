---
name: ielts-tutor-lessons
description: Author, revise, or review IELTS Tutor grammar lessons and their exercises for the app. Use for lesson drafts, examples, follow-up practice, and requests to review how a lesson reads on a phone.
---

# IELTS Tutor Lessons

Read `lessons/README.md` for the file format and look at the closest existing topic before authoring. Use the grammar topic, learner level, and priorities in the request. When working on a change to the shared lesson format, use `lessons/present-perfect-vs-past-simple/` as the pilot unless another topic is specified.

## Write for a phone

- Use English and original explanations, examples, and exercises. Clarify any requested exception for authored translation prompts.
- Build the lesson around a single useful distinction or construction. Explain when to use it, show its form, and contrast examples where the choice changes the meaning. Put IELTS applications under `## Apply it in IELTS` so the app renders them in the Examples step.
- Give Theory one teaching point per page. Choose page boundaries with `<!-- page -->` and put Hard-only theory or examples in `<!-- hard -->` blocks. Use the copyable template linked from `lessons/README.md`.
- Use short paragraphs, plain vocabulary, numbered decision steps, and narrow tables. Use an individual labeled example block for each sentence and put the comparison below the blocks. Follow the Markdown conventions in `lessons/README.md`.
- When a graph or diagram helps explain a rule, use a local PNG with readable labels and meaningful alt text. Prefer portrait assets and preview them at phone width and in the full-screen viewer.
- Plan Medium around a limited set of core uses. Teach those uses in plain language. For Hard, include the core uses and explicitly teach the additional conditions, exceptions, or cases before testing them.

## Write and verify practice

- Follow the main and follow-up JSON contracts in `lessons/README.md`. For a topic test, write 15–30 scored questions at each difficulty. Map each question to a use taught at that difficulty. Include questions on the additional Hard material in the Hard test. Keep three two-question follow-up sets per difficulty and use stable IDs.
- For a choice question, include exactly one intended answer among the options. For a constrained gap, list valid equivalent answers in `alternatives`. Check that the prompt gives enough context to choose the expected answer and that feedback explains the principle the learner can reuse. Set `cue` to the supplied word when a gap question asks the learner to transform it.
- Reuse the app's supported exercise types. Keep genuinely open responses in a draft until the requested grading workflow supports them.
- For a new or revised format, author or revise one pilot first. Review the rendered Theory, Examples, Practice, and Feedback screens on a phone or emulator, then incorporate the user's feedback before applying the format across topics. Report what you checked and any rendering you could not verify.
- The Tutor owns lesson materials. The main agent coordinates app registration and release verification when requested.
