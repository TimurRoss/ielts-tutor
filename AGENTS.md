# Development rules

## Language

- Use English throughout the project, including file and folder names, source code, comments, documentation, design and planning artifacts, Git commits, and GitHub release notes.
- Use English throughout the app, including its interface, topic names, and authored lesson content. Preserve the original text of personal card imports, including Russian translations. Clarify any exception for authored exercise prompts before implementing it.
- Use Russian when communicating directly with the user in chat.
- Apply these rules to all subagent assignments and deliverables.

## Subagents

- Use `gpt-6-luna` with `medium` reasoning for Codex subagents.
- The main agent owns planning, handoffs, integration, and final verification.
- Assign each subagent one independent task with a clear topic, deliverable, and file scope. Delegate multiple tasks only when they cover different topics, can be completed independently, and have no overlapping file scopes.
- If tasks share files or depend on each other, keep them with one owner or schedule them in sequence. For example, research on an unrelated topic can run alongside implementation in a separate set of files.
- Assign IELTS lessons and their associated exercises to the Tutor role.
- For IELTS Tutor grammar lessons and their exercises, apply the `ielts-tutor-lessons` skill at `.agents/skills/ielts-tutor-lessons/SKILL.md`. When delegating to Tutor, include the skill path so the subagent can load the same workflow.

## Releases

- Publish each completed milestone to GitHub immediately. Push the milestone commit to `main` and attach the signed Android APK to a GitHub release for app changes. Use the existing release workflow in `scripts/README.md`.
