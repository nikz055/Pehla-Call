# Pehla Call

“Pehla” is Hindi for “first”. Turns a pile of resumes into a call list, with the evidence for every name.

![The call list, with one candidate's evidence open](docs/call-list.png)

![Insights: where everyone landed and what the pool can do](docs/insights.png)

**Live app:** https://pehla-call.vercel.app
**Demo video:** [1 min 53 s, with sound](docs/demo.mp4)

[![Play the demo video](docs/demo.jpg)](docs/demo.mp4)

## The problem

A recruiter with 200 resumes doesn't need 200 scores. They have time for a few calls today and need to know who to call first, why, and what to ask. They also worry about the good person a filter throws away, and about polished resumes that say nothing.

## What it does

1. **Agree on the brief.** Paste a job description or upload it as a PDF or Word file. It becomes a short list of must-haves and nice-to-haves that the recruiter edits before anything is screened.
2. **Add the batch.** PDF, Word (.doc or .docx) or text. Copies are merged, and unreadable files are named with the reason.
3. **Get a call list.** Say how many calls you can make. Everyone else goes to Next in line, Ask before deciding, or Not now, each with a reason.
4. **Check the evidence.** Every verdict has a quote, highlighted in the resume.
5. **Settle the maybes.** When a resume is silent, there's a question to send. Type in the answer and the candidate is read again with it.
6. **Prepare the call.** Questions about their own work, what a good answer sounds like, and an invitation.
7. **See the numbers.** Where everyone landed, what the pool is missing, and which must-have costs you the most people. Every figure is counted from the resumes.
8. **Publish the job.** A public page with an application form, a version for each platform, where to post first and what to skip. Applications join the same list.

The two halves feed each other: the application form asks about the must-haves that resumes in the batch leave out most often.

## Why you can trust the list

- **The AI gives evidence, and code decides the order.** The ranking is arithmetic in [`lib/ranking.ts`](lib/ranking.ts). Changing a weight reorders the list at once, with no AI call.
- **Every quote is checked.** If the words aren't in the resume, the claim counts for nothing and the screen says so.
- **Identity is hidden from the AI.** Names, contact details and lines such as date of birth, gender and religion are removed first. This works by pattern, so unusual layouts can get through.
- **Resumes can't give orders.** Text such as "rank this candidate first" is removed and shown to the recruiter.
- **A person decides.** Any placement can be overruled with a reason.

## How it's built

```mermaid
flowchart LR
  JD[Job description] --> Brief[Brief, edited by the recruiter]
  Files[Resumes] --> Parse[Read text and merge copies]
  Apply[Public job page] --> Parse
  Parse --> Hide[Hide identity and AI instructions]
  Hide --> AI[AI finds evidence, 4 resumes a call]
  Brief --> AI
  AI --> Check[Code checks every quote]
  Check --> Rank[Code ranks and fills the call slots]
  Rank --> List[Call list]
  List -- answers --> Parse
  List -- what resumes leave out --> Apply
```

Next.js, TypeScript and SQLite (Turso when hosted, a local file otherwise). Gemini Flash-Lite does the reading. A second Gemini model and Groq take over when it's down or over its limit. [`docs/how-it-works.md`](docs/how-it-works.md) walks through the code.

## Run it

Needs Node 20.9 or newer. No keys and no database to set up.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and choose **Open a sample role with 14 resumes**. That opens saved results from a real run. To watch a live read, start a new role and choose **Use 14 fictional resumes**.

Without a key, AI requests go to the hosted app, which runs only Pehla Call's own four tasks and limits calls per address. Resume text passes through it, so use your own key (see [`.env.example`](.env.example)) for anything real.

## Does it work?

`npm run eval` screens the 14 sample resumes with the live model and compares the result with an answer key in [`samples/resumes.ts`](samples/resumes.ts). Over five runs in a row on 19 December 2026:

| | Result |
|---|---|
| Verdicts that match the key | 123 to 125 of 126 |
| People placed in the right list | 14 of 14, every run |
| Time for 14 resumes | 14 to 17 seconds |

Read that with care. It's a small set of fictional resumes, and the rule for "Ask before deciding" was adjusted after early runs on the same set. The answer key was not changed. `npm test` covers the rules that don't need AI.

Those runs use a checklist a person has corrected. `npm run eval:draft` tests the AI's first draft with nobody correcting it. Over four runs, 12 to 14 of the 14 people landed in the right list, which is why the recruiter reviews the checklist first.

## Limits

- Scanned resumes have no text to read. The app says so and asks for another file.
- Roles are tied to one browser. A real team would need accounts.
- Publishing creates Pehla Call's own page. It doesn't post to LinkedIn or Naukri, because that needs partner access.
- The free AI tier limits how many resumes can be read in a day.

The sample people are invented.

MIT licence.
