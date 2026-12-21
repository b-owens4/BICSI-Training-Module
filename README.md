# ITS Technician Exam Trainer

A mobile-friendly, self-hosted practice quiz app for studying the general topic
areas covered by an entry-level structured cabling / ITS ("BICSI Technician"
scope) certification. Pick the topics you want to drill, take a quiz, and
review a scored breakdown at the end. Your history and weak spots are tracked
on-device so you can watch progress over time.

**Live app:** enable GitHub Pages for this repo (see [Deploying](#deploying-to-github-pages) below) and it'll be reachable from your phone or laptop at a normal URL — no install required.

## About the questions

The 367 questions in `js/questions.js` were compiled by the repo owner from
their own BICSI Technician coursework study materials — not reproductions of
real, live BICSI certification exam content, and not something anyone else
should assume came from an exam. Each question's post-quiz explanation
includes a "Reference" line pointing back to the section of the course
materials it was drawn from, so you can cross-check it against the primary
source rather than trusting this app's framing of it.

This project is an independent, unofficial study aid. It is **not affiliated
with, endorsed by, or produced using confidential material from BICSI®**.

## Features

- **Topic selection** — choose any combination of the 13 domains below before
  starting a quiz.
- **Configurable quiz length** — several presets from 5 up to All, based on
  how many questions are available in your selected topics.
- **Select-all-that-apply questions** — a subset of questions allow multiple
  correct answers; you must pick exactly the full correct set to get credit.
- **Diagram questions** — a few questions reference a supporting image
  (shown inline) rather than being purely text-based.
- **No reveal during the quiz** — you won't see right/wrong per question;
  everything is scored and explained on the summary at the end.
- **Flag for review** — mark any question to revisit before you see your
  results; a dedicated screen lets you jump back and change an answer.
- **Scored summary** — overall score, a per-topic accuracy breakdown, and a
  full question-by-question review (every question, not just missed ones).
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
| Structured Cabling & Network Fundamentals | 19 |
| Telecommunications Pathways & Spaces | 55 |
| Copper & General Cable Installation | 25 |
| Fiber Optics (Theory & Installation) | 79 |
| Testing & Troubleshooting | 24 |
| Grounding & Bonding | 26 |
| Firestopping | 19 |
| Safety | 16 |
| Codes & Standards | 14 |
| Project Documentation & Administration | 36 |
| Professionalism & Business Practices | 9 |
| Wireless & Specialty Systems | 18 |
| Renovation, Retrofit & Cutover | 27 |

(367 total, including 11 select-all-that-apply questions and 3 with a
supporting diagram.)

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
  id: "q368",                      // unique id
  domain: "cabling-fundamentals",  // must match an id in DOMAINS
  question: "Your question text?",
  choices: ["Choice A", "Choice B", "Choice C", "Choice D"],
  correct: 0,                      // index of the correct choice
  explanation: "Reference: your BICSI course materials, section X-YY.",
}
```

For a "select all that apply" question, use an array of indices and set
`multi: true`:

```js
{
  id: "q369",
  domain: "wireless",
  question: "Which of the following are examples of X? Select all that apply.",
  choices: ["A", "B", "C", "D"],
  correct: [0, 2],   // every correct index; all must be selected for credit
  multi: true,
  explanation: "Reference: your BICSI course materials, section X-YY.",
}
```

A question can also reference a supporting diagram with an optional `image`
field (a path under `images/`, e.g. `"images/q368-example.png"`).

To add a new topic/domain entirely, add an entry to the `DOMAINS` array at
the top of the same file first, then add questions using that new domain id.

## Data & privacy

All progress (quiz history, per-question stats) is stored only in your
browser's `localStorage` — nothing is sent to a server. Clearing your browser
data, using a different browser, or switching devices will not carry your
history over automatically; use the Export/Import buttons in the footer to
move a snapshot manually.
