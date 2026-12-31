# Next milestone: Grammar lessons and tests

## Pilot lesson and mobile reading

- Use Present Perfect vs Past Simple as the pilot. Review it in the Android app before migrating other lessons.
- Give headings and body text distinct typography. Remove “Connect past events to the present or place them in a finished time” from the lesson and its expanded Library card.
- Use plain English, short explanations, numbered decision steps and readable tables. Include graphs or diagrams where they clarify a rule. Prefer portrait illustrations and render figures with a corner button that opens a full-screen viewer.
- Set examples apart in lightly colored blocks with a small `Example` label above each sentence. Use `Example 1` and `Example 2` where numbering helps a comparison.
- Let learners move backward and forward between Theory and Examples. After starting the test, require a submitted answer before advancing. Keep previous questions and lesson pages unavailable within the active attempt.
- Frame the supplied word to transform in gap questions, such as `undertake`. Leave the blank and the answer field separate.

## Universal lesson Markdown

- Give Tutor one documented Markdown format for lesson content. Use standard Markdown for headings, paragraphs, numbered steps, tables, and images. Use `> **Example:** ...` (or `> **Example 1:** ...`) for a separate example. Include meaningful alt text for every image and explain how to add a visible caption when needed.
- Keep styling in the shared app renderer. It turns example blocks into orange callouts, formats tables for phone screens, and renders images with their descriptions and a full-screen control. The lesson author writes content using the documented block types.
- Use the [copyable template](grammar-lesson-template.md) and the pilot lesson to check the authoring structure. A standalone `<!-- page -->` starts a new Theory page. Put additional Hard material in `<!-- hard -->` blocks. Examples remains a separate screen.

## Grammar research before lesson authoring

- Use the [grammar research packet](../research/grammar/arena-research-brief.md) to assign the first topic dossiers to a Codex subagent on GPT-6 Luna with medium reasoning. The same packet can be used for later research through Pi and Arena. Review the dossiers before Tutor writes lessons with the existing lesson skill.

## Topic tests and progression

- Define a smaller set of core uses for Medium. Teach those uses and test only those uses. Hard includes the core uses and adds uses or exceptions that its own test also covers.
- Provide 15–30 scored questions for each topic and difficulty. Keep quick recap questions from other topics out of the score.
- Add separate editable Medium and Hard pass marks in Settings. Default to 70% and 80% respectively. Show the applicable pass mark and result, and let the learner retry a failed test.
- Unlock the next topic in the Grammar path only after the learner passes the current topic at the applicable pass mark. Check that the lock holds for any route into a later topic.

## Arena feedback and open-answer grading

### On-demand explanation

- Offer `Ask AI` after checking either a correct or an incorrect answer. Send a request only when tapped. Include the topic, difficulty, question, any options, learner answer, and authored answer.
- Use the selected Arena text model. Default to GPT-6 Luna and allow learners to switch models in Settings. Load the available models for the learner's API key.
- Display a short plain-English explanation of the rule and the clue in the question. Keep the existing grade as the source of truth. Use the `explain-the-task` skill for the explanation contract and examples.

### Open-answer translation

- Add grammar exercises that show a Russian sentence and ask the learner to write an English translation using the target construction. Russian is allowed for the source sentence in this exercise type. Keep the instructions, rubric, feedback, and interface in English.
- On submission, use the Arena text model selected in Settings, with GPT-6 Luna as the default. Send the topic, difficulty, target construction, source sentence, learner translation, author-provided reference translations, and grading rubric.
- Grade meaning, target grammar, other grammar, and word choice separately from zero to two points. Show the four marks and the score out of eight. Give full word-choice credit for precise, natural everyday English. An article error outside the target affects other grammar when meaning and the target construction remain clear.
- Open standalone practice with separate controls for target grammar and translation hints, both off by default. Let the learner select three to ten questions, five by default. Draw distinct items from the topic and difficulty pool and show the overall score after the last answer.
- Record completed translation practice and its question count separately from grammar tests and card reviews. A new streak day requires a passed grammar topic test, completed standalone translation practice, and the card review target. Keep previously earned days under the rules in effect at the time.
- Validate the structured result before displaying or saving it. Give a short explanation, identify any significant error, and show one possible corrected translation. If a response cannot be graded because the request fails or the output is invalid, keep the learner's text and allow retry without recording a grade.
- Offer an AI-graded version of the topic test for the three verified exercise and difficulty pairs. Replace one ordinary question with one translation, keeping the same total and pass mark. Award one point if meaning and target grammar both meet the task and the English has at most minor issues. See the [Arena translation check](../research/arena-translation-check.md).
- If Arena fails during the AI-graded test, keep the current question and retain the typed translation. Retry grading from that question. Record no score and make no change to topic access while grading is unresolved.

## Vocabulary quick capture

- Add a circular `+` button to Today that opens quick capture for one or more term and translation pairs.
- Save new cards to a separate `New Words` inbox. Allow the learner to move each card to an existing topic or create a topic from the same picker. Keep vocabulary topics flat and preserve the original card text.
- Verify that moved cards disappear from the inbox and appear in the chosen topic.

## Study statistics

- Open Statistics from the weekly calendar on Today. Show one activity tile per local calendar day, with darker shades for more completed grammar sessions and reviewed cards.
- Provide Week and Month views with navigation into earlier periods. Show active days, completed grammar sessions, and reviewed cards, with previous-period counts for comparison. Tapping a date shows its recorded activity.

## Mistakes history

- Open Mistakes history from Settings. List recent mistakes with filters for grammar, translations, and vocabulary.
- Recover existing grammar mistakes from saved sessions and bundled lesson content. For new mistakes, save the question, learner answer when supplied, and the correction and feedback when available.
- Record partially correct translations from completed practices, missed grammar questions from saved sessions, and missed vocabulary cards from review. Keep history on the device and leave study scoring and scheduling rules intact.

- Provide Clear history with confirmation for all categories. Record the last cleared grammar session so older mistakes stay hidden and new mistakes continue to appear.

## Mixed grammar review

- Schedule follow-up questions after a passed 15-minute grammar lesson. Use one due-review queue with questions shuffled across all eligible topics, like the flashcard queue.
- Remove the Recommended section from Library → Grammar topics when the mixed review queue launches.
- Keep existing due dates. Start new reviews one day after passing a lesson, then use 3-, 7-, 14-, 30-, 60-, and 90-day gaps after successful reviews. After a miss, return that topic to the queue the next day and prioritize its unresolved questions. Advance each topic only after all its queued questions are answered.
- Include optional Arena-graded translation questions within the same queue. If Arena cannot grade a translation, keep its answer and place in the queue so the learner can retry.
- Keep mixed reviews separate from new lessons and topic pass marks. Record mistakes from the mixed queue in Mistakes history.

## Saved flashcard review settings

- Add a Save button to the Review Words settings panel. Save the review mode, card direction, and answer checking preference on the device. Restore these choices when the learner reopens Review Words, including after restarting the app.
- Use the same saved settings for scheduled and quick flashcard reviews, including sessions launched from Today.

## Written flashcard feedback

- After an incorrect written answer, show the correct answer in green and the learner's submitted text in black directly underneath, in the same card.
- Add a small `I got it right` action for an answer marked incorrect. Treat the override as a correct answer for the session result and spaced-review schedule, and omit it from Mistakes history.

## Flashcard self-grading and review intervals

- After revealing a flashcard, show two actions: `I remembered` and `I got it wrong`. A remembered card moves to the next spaced-review interval. A missed card moves back one interval, with a minimum of one day. For example, if a correct answer would move a card from 14 to 30 days, a missed answer schedules it in 7 days.
- During a quick review, a missed card can bring its next review forward. Use the earlier of its existing date and the shorter interval calculated from the miss.

## Vocabulary mastery garden

- Add a Words tab in Statistics. Show the total vocabulary count and both the exact card count and percentage for Well remembered, Needs review, and New or weak.
- Derive the three groups from the saved flashcard review level and due date. Start with a 14-day interval threshold for Well remembered, with the next review still in the future. Use New or weak for cards without a review schedule and cards at the shortest interval. Put other scheduled cards, including due and overdue cards at longer intervals, in Needs review. Reuse the review scheduler as the source of truth.
- Use three distinct flower states with editable vector sources: a bright open bloom for Well remembered, a quieter half-open flower for Needs review, and a closed bud for New or weak. Make the stages recognizable by silhouette as well as by color.
- Show 100 flowers in a mixed arrangement scaled to the percentage of each group. Keep the arrangement stable between visits and show an empty state when there are no cards to count.
- Add a compact version of the same garden below Review Words on Today. Tapping it opens the Words tab in Statistics.

## Grammar curriculum expansion

- Add Past Narrative and Habits and Future Forms after Relative Clauses in the default syllabus. Append the new lessons to existing installs through the syllabus migration so saved order and completions carry forward.
- Provide Medium and Hard theory, topic tests, follow-up questions for Grammar review, and standalone translation practice for both lessons. Use the [verified rules in the source list](../research/grammar/sources.md#past-narrative-and-future-forms) and original examples and exercises.

- Add Modals and Passives after Future Forms. Cover rules, permission, and deductions in Modals. Cover simple, perfect, modal, and reporting passives in Passives, with examples for IELTS process descriptions. The sourced rules are listed in the [grammar references](../research/grammar/sources.md#modals-and-passives).

- Add Reported Speech and Comparison and Contrast after Passives, with Medium and Hard lessons, tests, spaced review, and standalone translation practice. See the [grammar references](../research/grammar/sources.md#reported-speech-comparison-and-contrast).

## Quizlet starter sets

- Include the full ACTUAL and IELTS Friday Topics exports in the same milestone as the new lessons. Keep the original terms and definitions, including Russian translations. Use stable set IDs so app updates do not restore cards the learner deleted. Both IELTS Friday Topics sets belong in Food.
