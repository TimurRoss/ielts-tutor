# Arena translation grading check

The benchmark uses the app's `assessTranslation` implementation and the default model, `gpt-6-luna`. The original check sent 12 synthetic answers twice to live Arena. The four-criterion check sends 14 answers twice. The cases cover three exercises from three grammar topics, including alternate wording, regional spelling, minor punctuation, material errors in meaning or target grammar, and an off-task instruction in the answer.

The candidate rule awards one point when meaning and target grammar both meet the task and English has at most minor issues. The benchmark compares that decision with the expected decision for each case. The app also uses this rule in the optional scored pilot. The pilot covers these three exercises and their respective difficulties.

| Run | Expected credit matched | Valid responses | Median response time |
| --- | ---: | ---: | ---: |
| Original wording and grader instructions | 21/24 | 24/24 | 1.69 s |
| Revised wording and grader instructions | 24/24 | 24/24 | 1.64 s |
| Four-criterion grader with separate word choice | 28/28 | 28/28 | 1.81 s |

All three original disagreements rejected valid answers to `relative-th2`. The Russian word for interview can be singular or plural in the original sentence, and the references used the plural. The revised source specifies several interviews, the references convey that quantity, and the grader now treats details that the source leaves open as flexible. The rerun credited all 12 acceptable submissions and rejected all 12 submissions with material errors or missing task requirements. Billed cost was unavailable from this run.

The four-criterion run also checks partial-credit boundaries. An extra article lowers only the other-grammar mark, an awkward collocation lowers only the word-choice mark, and a clear word that reverses a fact lowers meaning without a word-choice penalty. Precise everyday vocabulary receives full credit.

Run with Node.js 24 and an authorized Arena key in `~/.arena/token`.

```sh
node scripts/check-arena-translation.mjs
```

The script prints each result and exits with a failure status on any disagreement or request error. `tests/arena.test.ts` also covers retrying a network failure and an invalid response with the original answer. The live check covers GPT-6 Luna, the default model. The scored test uses the model selected in Settings. Expand live coverage before adding more scored translations. The translation screen test simulates a service failure and verifies that the answer stays visible, Continue stays unavailable, and the retry sends the same answer.
