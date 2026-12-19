# How the code works

Read these five files first. They hold the decisions; the rest is screens and storage.

| File | What it decides |
|---|---|
| `lib/types.ts` | The shapes everything else uses |
| `lib/ai/tasks.ts` | The four things AI is asked to do, with the exact instructions |
| `lib/screen.ts` | How a batch is read and how answers are checked |
| `lib/ranking.ts` | Who goes in which list, and in what order |
| `lib/store.ts` | What is saved, and when a resume must be read again |

## Following one resume

1. `components/upload.tsx` sends each file on its own, so one bad file can't block the rest.
2. `lib/parse.ts` gets the text. `addCandidate` in `lib/store.ts` saves it once, using a hash of the text to spot copies.
3. The page calls `/api/roles/[id]/screen` again and again. Each call takes up to four unread resumes with one SQL `UPDATE`, so two tabs can't take the same one. Small calls also fit inside a serverless time limit.
4. `lib/redact.ts` hides identity and removes text written to the AI.
5. The model returns a verdict and a quote for every requirement.
6. `checkQuote` looks for the quote in that resume. Reading four at once could let the model mix people up, and this catches it, because someone else's words aren't there. If the model miscopied a word at the edge of a real quote, only the part that's really in the resume is kept.
7. `rankCandidates` puts everyone in a list. It runs in the browser too, which is why changing a weight is instant.

## The ranking rules

- Must-haves count double. A partial counts half.
- A conflict with a must-have means Not now.
- Silent on up to a third of the must-haves, with at least half shown, means Ask before deciding.
- Nothing silent and at least three quarters shown means Call first, until the slots run out. Then Next in line.
- The recruiter's own decision beats all of this.
- A tie goes to whoever came first.

## The numbers

`lib/insights.ts` counts everything on the Insights page from the screened resumes. “What's shrinking your list” reruns the ranking once for each must-have, as if it were only nice to have, and reports how many more people would be ready to call.

## When a resume is read again

Each role has a brief version. Adding or rewording a requirement raises it, and results from an older version stop counting. Changing a weight, or moving something between must-have and nice-to-have, doesn't raise it, because the evidence is still the same.

## Choices and their cost

- **SQLite instead of MongoDB.** A clone runs with nothing to install, and the claim step needs one atomic update. The cost is JSON kept in text columns for findings.
- **A cookie instead of accounts.** Anyone can try it in one click, and each browser sees only its own roles. The cost is that a team can't share.
- **Platform advice from a table, not the model.** `lib/platforms.ts` gives the same answer each time and can explain it. The cost is keeping the table up to date.
- **Four resumes per AI call.** It saves requests on the free tier. The cost is that one failed call affects four, so anything missing is retried alone.
