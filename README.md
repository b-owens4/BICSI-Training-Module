# ITS Technician Exam Trainer

A mobile-friendly, self-hosted practice quiz app for studying the general topic
areas covered by an entry-level structured cabling / ITS ("BICSI Technician"
scope) certification. Pick the topics you want to drill, take a quiz, and
review a scored breakdown at the end. Your history and weak spots are tracked
on-device so you can watch progress over time.

**Live app:** enable GitHub Pages for this repo (see [Deploying](#deploying-to-github-pages) below) and it'll be reachable from your phone or laptop at a normal URL — no install required.

## Important: about the questions

This tool does **not** contain, and was not built from, real BICSI exam
questions. BICSI's actual exam content is confidential under their candidate
agreement, and using leaked/real past-exam questions ("exam dumps") violates
that agreement and can put your certification eligibility at risk.

Instead, every question in `js/questions.js` is **original practice content**
written to cover the same general subject areas a Technician-level exam
draws from: structured cabling fundamentals, telecom spaces, copper and
fiber installation, testing/troubleshooting, grounding & bonding,
firestopping, safety, codes/standards awareness, and labeling/administration.

This project is an independent, unofficial study aid. It is **not affiliated
with, endorsed by, or produced using confidential material from BICSI®**.

## Features

- **Topic selection** — choose any combination of the 10 domains below before
  starting a quiz.
- **Configurable quiz length** — 10/20/30/50/All, based on how many questions
  are available in your selected topics.
- **Immediate feedback** — see the correct answer and a short explanation
  right after you answer each question.
- **Scored summary** — overall score, a per-topic accuracy breakdown, and a
  full review of every question you missed (optionally show correct ones too).
- **Progress tracking** — every attempt is saved on-device (`localStorage`),
  with an overall stats view and a "weakest topics" panel on the History tab.
- **Prioritize missed questions** — an optional setup toggle that weights
  question selection toward ones you've gotten wrong before.
- **Retry missed questions** — one tap after a quiz to drill just what you got
  wrong.
- **Works on phone or laptop** — responsive layout, plus a web app manifest so
  you can "Add to Home Screen" on mobile for an app-like icon/launch.
- **Export/Import progress** — since progress is saved per-browser/device,
  use the footer's Export/Import buttons to move a JSON snapshot of your
  history between your phone and laptop if you want them in sync.

## Topic domains

| Domain | Questions |
|---|---|
| Structured Cabling Fundamentals | 10 |
| Telecommunications Spaces | 10 |
| Copper Cable Installation | 10 |
| Fiber Optic Installation | 10 |
| Testing & Troubleshooting | 10 |
| Grounding & Bonding | 10 |
| Firestopping | 8 |
| Safety | 8 |
| Codes & Standards | 9 |
| Labeling & Administration | 8 |

## Running it locally

No build step or dependencies — it's plain HTML/CSS/JS. From the project
folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000 in a browser
```

Or just open `index.html` directly in a browser (some browsers restrict
`localStorage` on `file://` URLs, so the local server method above is more
reliable).

## Deploying to GitHub Pages

1. Merge/push this code to your repo's default branch.
2. In the repo on GitHub: **Settings → Pages**.
3. Under "Build and deployment", set **Source** to "Deploy from a branch".
4. Choose the branch (e.g. `main`) and folder `/ (root)`, then **Save**.
5. GitHub will give you a URL like `https://<username>.github.io/<repo>/`.
   Open that on your phone or laptop — you can also "Add to Home Screen" on
   mobile for quick access.

## Adding more questions

Open `js/questions.js` and add an object to `QUESTION_BANK` following this
shape:

```js
{
  id: "cf-11",                 // unique id, prefix matches the domain
  domain: "cabling-fundamentals", // must match an id in DOMAINS
  question: "Your question text?",
  choices: ["Choice A", "Choice B", "Choice C", "Choice D"],
  correct: 0,                  // index of the correct choice
  explanation: "Why that answer is correct.",
}
```

To add a new topic/domain entirely, add an entry to the `DOMAINS` array at
the top of the same file first, then add questions using that new domain id.

If you have your own study notes, a topic list, or non-confidential review
material you'd like reflected in the question bank, feel free to paste/share
it and have it incorporated the same way — just written as new original
questions, not reproductions of real exam content.

## Data & privacy

All progress (quiz history, per-question stats) is stored only in your
browser's `localStorage` — nothing is sent to a server. Clearing your browser
data, using a different browser, or switching devices will not carry your
history over automatically; use the Export/Import buttons in the footer to
move a snapshot manually.
