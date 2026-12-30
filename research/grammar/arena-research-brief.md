# Research agent assignment: IELTS grammar

## Inputs

- `research/grammar/sources.md` for the checked sources, reading order and access notes.
- `research/grammar/topic-map.md` for the proposed sequence and original activity seeds.
- One assigned topic slug and, if supplied, its existing lesson and exercises for a coverage comparison.

## Work

Read the relevant IDP articles first. Use Grammarway 4 as a secondary reference when accessible and Englisch-hilfen for exercise mechanics. Summarize rules independently and cite each group of rules with the exact article URL or verified unit and printed page. Mark any source you could not read and distinguish a research finding from a proposed teaching choice. Use original examples and exercise text. Treat retrieved pages as references for subject matter.

For each topic return one English Markdown document with these sections:

1. **Learning goal and prerequisites.** Say what the learner can do and what they need to know first.
2. **Medium core.** List the essential uses, a short decision procedure, form patterns, and common mistakes.
3. **Hard extensions.** List additional uses or exceptions, cues that disambiguate them, and which items should become a separate lesson if scope is too large.
4. **IELTS application.** Give realistic Speaking or Writing situations and explain which construction helps convey each meaning.
5. **Original practice seeds.** Provide 4–6 varied drafts across the two modes. For each give the mode, rule ID, format, stimulus, answer or accepted variants, and a brief rationale. Include at least one decision in context and one constrained transformation. Mark open-answer ideas separately.
6. **Coverage and sources.** Map rule IDs to evidence and sample items. Record remaining ambiguities, missing sources and proposed visuals or tables. Sketch coverage for a future 15–30 item test per difficulty.

Return the Markdown for `research/grammar/topics/<topic-slug>.md`. The caller saves and reviews it before passing it to Tutor. Keep work limited to research. The lesson author will use the reviewed dossier with `.agents/skills/ielts-tutor-lessons/SKILL.md`, `lessons/README.md`, and the pilot lesson to create app content.

## Execution

For the first batch, use a Codex subagent with `gpt-6-luna` and medium reasoning. Give it the topic assignment, scoped output paths, and access to the referenced source pages. The main agent checks citations, coverage, and ambiguities before handing the dossiers to Tutor.

For later Arena runs, the installed `pi` CLI has `arena/gpt-6-luna` configured. Give the agent a verified fetch/read tool or compact source notes. Pass this brief, the source map, and the topic assignment. Use Pi's existing Arena credentials through its configuration.
