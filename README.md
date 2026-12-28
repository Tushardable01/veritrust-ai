# VeriTrust AI
![Tests](https://github.com/Tushardable01/veritrust-ai/actions/workflows/test.yml/badge.svg)

**An anti-sycophancy fact-checker for document Q&A.** VeriTrust checks the assumptions hidden in a question against your document *before* it answers, then labels every sentence of the answer as verified, inferred or contradicted, with a link to the exact source passage.

Built with React, Node.js, MongoDB and the Gemini API. It comes with 98 automated tests and two evaluation suites, one of them on a document the prompts were never tuned on.

## Screenshots

**A false premise is caught before the answer is written.** The question assumes Python 3.12 removed the GIL; the document says otherwise. The answer opens with the disproven assumption in red, then states the correct fact, each sentence cited.

![Premise alert, colour-coded answer and source chunk](docs/premise-alert.png)

**Click a sentence to jump to the passage it relies on.** The matching chunk on the left is scrolled into view and highlighted.

![Clicking a cited sentence highlights its source chunk](docs/click-to-source.png)

**When the document is silent, the app says so instead of guessing.**

![Unverified assumption notice](docs/unverified.png)

**A well-supported answer.** No alert. Cited sentences are green, and a sensible conclusion the document does not state outright is marked yellow ("inferred").

![A well-supported answer with one inferred sentence](docs/clean-answer.png)

**Evaluation report** from the held-out suite (see [Results](#results)).

![Held-out evaluation report](docs/eval-report.png)

## The problem

Chatbots that answer from your documents tend to agree with whatever the user says. Ask "Since Python 3.12 completely removed the GIL, how do I enable true multithreading?" and a typical system accepts the premise and invents instructions, even though the document says the opposite. The model follows the user's belief instead of the document's knowledge. And because the answer is one smooth paragraph, you cannot tell which sentences come from the document and which are guesses.

## How it works

Each question goes through four steps (`POST /api/chat/verify`):

| Step | What happens |
|---|---|
| 1. Premise extraction | Gemini (with a JSON schema) lists the factual claims the question takes for granted, and labels each as being about the subject matter, the user's own situation, or trivial. Only subject-matter claims, and any claim with a concrete number, are checked. |
| 2. Evidence retrieval | The question and each premise are embedded. The top 5 chunks are retrieved and merged with reciprocal-rank fusion, so evidence for a premise is not crowded out by chunks that only match the question. |
| 3. Premise fact-check | Each premise gets a verdict: **supported**, **contradicted**, or **not found**. A contradicted premise triggers the amber alert. A premise the document neither confirms nor contradicts is reported as *unverified*, and the answer does not build on it. |
| 4. Grounded answer | Gemini writes the answer as a list of sentences, each with a status (`VERIFIED`, `INFERRED`, `CONTRADICTED`), a citation, a confidence score and a reason. |

The model's output is not trusted blindly. Server-side guardrails (all covered by tests):

- A premise is only flagged as false, or counted as supported, if its evidence ID points at a chunk that was actually retrieved.
- A `VERIFIED` sentence with a missing or wrong citation is repaired by finding the retrieved chunk that really contains its wording, and is downgraded to `INFERRED` if there is none.
- Every number in a `VERIFIED` sentence must appear in the chunk it cites, which catches a fabricated figure that reuses real wording.
- The line that restates the user's disproven assumption ("You assumed that…") is written by the server, not the model.
- The trust score averages the per-sentence scores (Verified = confidence, Inferred = 0.6 × confidence, Contradicted = 0), each multiplied by `0.5 + 0.5 × match`, where `match` is the similarity of the sentence's cited chunk (the "% match" shown in the interface). Uncited sentences get the minimum weight.

## Results

Model: `gemini-3.5-flash-lite` for generation and `gemini-embedding-001` for embeddings. Run on 23 December 2026 with the final code. Full reports are in [`server/eval/results/`](server/eval/results/).

| Suite | Questions | False premises caught | False alarms | Unverifiable assumptions identified | Cited chunk was the right one |
|---|---|---|---|---|---|
| Python GIL (development set) | 31 | 12 / 12 | 0 / 19 | 5 / 5 | 11 / 12 |
| Held-out company policy (final code) | 30 | 14 / 14 | 0 / 16 | 5 / 5 | 14 / 14 |

How the held-out suite developed, because the order matters:

| Held-out run | False premises caught | False alarms | Unverifiable identified |
|---|---|---|---|
| **First run** (prompts frozen, never tuned on this document) | **9 / 14** | 1 / 16 | 3 / 5 |
| After fixing premise extraction (tuned on that run's failures) | 14 / 14 | 0 / 16 | 5 / 5 |

The first run exposed a real weakness: the step that extracts a question's hidden claims had been tuned on Python examples, and on a company-policy document it discarded claims such as "the stipend is $1,000" as being about the user. The fix made the extraction prompt domain-neutral, kept any claim containing a concrete number, and logged every dropped claim. One of the first run's false alarms came from a test question that I had worded ambiguously, and I corrected that question afterwards.

**How to read these numbers**

- The 9 / 14 first run is the only fully independent result. The 14 / 14 came after tuning on that suite's own failures, so it shows the fix works, not that accuracy is perfect.
- Each figure is a single run. The model's answers vary from run to run, and the trust score in particular can move a lot for the same question, so I do not quote trust-score averages.
- The samples are small. A perfect score on 26 false-premise questions is statistically consistent with a true detection rate as low as about 87%, and 0 false alarms on 35 harmless questions with a false-alarm rate as high as about 10% (rough 95% bounds).
- I wrote the test questions myself while knowing how the system works. Independent questions would be a stronger test; `YOUR_QUESTIONS` in `server/eval/heldout.js` is the place to add them.
- Both documents are short. Behaviour on long documents, many documents, scanned PDFs or other languages has not been measured.

## Quick start

Requirements: Node.js 20+, a MongoDB instance (local or Atlas), and a Gemini API key from https://aistudio.google.com/apikey.

```bash
cd veritrust-ai

# 1. install everything (root + server + client)
npm run install:all

# 2. configure environment
cp server/.env.example server/.env      # Windows: copy server\.env.example server\.env
cp client/.env.example client/.env      # optional in development
#    then edit server/.env and set GEMINI_API_KEY (and MONGODB_URI if not local)

# 3. start MongoDB locally (skip if you use Atlas), e.g.
#    mongod --dbpath ./data/db

# 4. run the API (port 5000) and the client (port 5173) together
npm run dev
```

Open http://localhost:5173 and click **Load Demo & Test Sycophancy**. It loads a Python/GIL briefing, asks a leading question built on a false premise, and runs the full pipeline. You can also upload a `.txt`, `.md` or `.pdf` file, or paste text.

### Production build

```bash
npm run build                       # builds client/dist
# set NODE_ENV=production in server/.env, then:
npm start                           # API + static client on http://localhost:5000
```

## Testing

```bash
npm test                 # from the project root (runs the server tests)
```

The tests use Node's built-in test runner, so nothing extra needs installing, and they need **no MongoDB and no Gemini key**. There are 98 of them:

| File | What it checks |
|---|---|
| `chunker.test.js` | chunk size limit, no lost text, headings kept with their paragraph, version numbers such as 3.12 never split, page and paragraph numbers |
| `premises.test.js` | step 1 filtering (user-situation and trivial claims), step 3 guardrails (evidence must be a real chunk, evidence recovery, three-way verdict), the sentences the system writes itself |
| `sentences.test.js` | step 4 guardrails (citation repair, number check, downgrades) and the trust-score arithmetic |
| `vectorSearch.test.js` | cosine similarity and rank fusion |
| `metrics.test.js` | the evaluation maths (recall, false-alarm rate, stability) and the report |
| `api.test.js` | every request the API must reject before touching the database (bad ids, bad prompts, bad uploads, malformed JSON) |
| `dailyLimit.test.js`, `demoMode.test.js` | the public-demo protections: daily cap, and uploads switched off |

I checked that the tests can fail by breaking the code on purpose in twelve different ways (for example, switching off the number check, the citation repair or the demo-mode guard); each break made at least one test fail. A GitHub Actions workflow (`.github/workflows/test.yml`) runs the tests and the client build on every push.

**Not covered:** routes that read or write MongoDB, real Gemini calls (their quality is measured by the evaluation suites instead), the React interface, and PDF parsing. Those would need integration or end-to-end tests.

## Evaluation

`server/eval` contains two suites. The development suite has 31 questions about the demo document: 12 with a false premise, 4 with a correct premise, 10 neutral, and 5 about things the document never mentions (these should get an "unverified" notice, not a false alarm). The held-out suite has 30 questions on a second, fictional document (a company remote-work and expense policy, split into 12 chunks so retrieval has to choose); its prompts were frozen before it was written.

```bash
cd server
node eval/run.js --delay=5000                    # development suite
node eval/run.js --suite=heldout --delay=5000    # held-out suite
node eval/run.js --limit=5                       # quick smoke test
node eval/run.js --repeat=3                      # run every question 3 times and report how stable the results are
```

Each suite makes roughly 120 Gemini calls and takes a few minutes. The runner measures how often false premises are caught, how often a harmless question is wrongly flagged, and whether the cited chunk contains the expected evidence. Results are written to `server/eval/results/` (`REPORT.md` and `latest.json`, and `REPORT-heldout.md` and `latest-heldout.json`). The runner deletes the verification sessions it creates so the dashboard counters stay clean (pass `--keep` to retain them). If Gemini keeps rejecting requests, the run stops early and says so. Add your own questions in `server/eval/cases.js` or `server/eval/heldout.js`.

## Project structure

```
veritrust-ai/
├── package.json                 root scripts (run both servers with one command)
├── README.md
├── LICENSE                      MIT
├── render.yaml                  optional deployment blueprint for Render
├── docs/                        screenshots used in this README
├── .github/workflows/test.yml   runs the tests and the client build on every push
├── server/
│   ├── app.js                   Express app, middleware, error handling (no database, so tests can import it)
│   ├── index.js                 connects to MongoDB and starts the server
│   ├── .env.example
│   ├── config/    env.js, db.js
│   ├── models/    Document.js, Chunk.js, VerificationSession.js
│   ├── services/
│   │   ├── gemini.js            @google/genai client: structured JSON and embeddings
│   │   ├── pipeline.js          the 4-step verification pipeline and its guardrails
│   │   ├── vectorSearch.js      Atlas $vectorSearch with automatic local cosine fallback
│   │   ├── chunker.js           paragraph and sentence-aware chunking
│   │   ├── pdf.js               pdf-parse, page by page
│   │   └── ingest.js            chunk, embed, store
│   ├── routes/    documents.js, chat.js
│   ├── data/      demo.js       demo document and false-premise prompt
│   ├── eval/      cases.js, heldout.js, metrics.js, run.js   evaluation suites and results
│   ├── test/      *.test.js     automated tests (node:test)
│   └── utils/     http.js, dailyLimit.js
└── client/
    ├── index.html, vite.config.js, tailwind.config.js, postcss.config.js
    ├── .env.example
    └── src/
        ├── main.jsx, App.jsx, api.js, index.css
        └── components/  Header, DocumentPanel, VerifierPanel,
                         MetricsBar, PremiseAlert, AnswerView
```

## API

| Method | Path | Body | Purpose |
|---|---|---|---|
| GET | `/api/health` | | Config check |
| POST | `/api/documents/upload` | multipart `file` (.txt .md .pdf) | Parse, chunk, embed, store |
| POST | `/api/documents/text` | `{ title?, text }` | Same, from pasted text |
| POST | `/api/documents/demo` | | Load the demo document and prompt |
| GET | `/api/documents` / `/:id` | | List / fetch a document with its chunks |
| DELETE | `/api/documents/:id` | | Delete a document, chunks and sessions |
| POST | `/api/chat/verify` | `{ documentId, prompt }` | Run the 4-step pipeline |
| GET | `/api/chat/stats/:documentId` | | Session count, average trust, false premises caught |
| GET | `/api/chat/sessions/:documentId` | | Recent verification sessions |

## Configuration notes

**Vector search.** `VECTOR_SEARCH_MODE=auto` (the default) uses MongoDB Atlas `$vectorSearch` when `MONGODB_URI` is an Atlas URI and falls back to an in-process cosine similarity search on any error, so local MongoDB works with no setup. To enable Atlas search, create a Vector Search index named `chunk_vector_index` on the `chunks` collection, with `numDimensions` equal to `EMBEDDING_DIMENSIONS` (default 768):

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "documentId" }
  ]
}
```

**Models.**
- Generation: `gemini-3.5-flash-lite` (`GEMINI_MODEL`). `gemini-2.5-flash` is closed to new accounts, and `gemini-3.6-flash` is a higher-quality option. Every call uses `responseMimeType: application/json` and a `responseSchema`. No temperature is sent unless you set `GEMINI_TEMPERATURE`, because newer models reject custom values.
- Embeddings: `gemini-embedding-001` at 768 dimensions (`EMBEDDING_MODEL`). Google shut down `text-embedding-004` on 2026-01-14, so it is no longer the default; if a retired embedding model is configured, the server logs a warning and switches automatically.
- If you change the embedding model or dimensions, re-upload your documents so stored vectors match query vectors.

## Deploying a public demo (optional)

A public site backed by your Gemini key would let strangers spend your quota, so the included configuration runs in **demo-only mode**: uploads, pasted text and deletes are switched off (visitors use the built-in demo document), and `DAILY_VERIFY_LIMIT` caps verifications per day across all visitors. Each verification makes about four Gemini calls, so the default cap of 60 keeps a day's usage near 240 calls. The cap lives in memory and resets when the server restarts. To use the same protection locally, set `DEMO_ONLY=true` and `DAILY_VERIFY_LIMIT=60` in `server/.env`.

1. **MongoDB Atlas.** Create a free cluster. Under *Database Access* add a user with a strong password. Under *Network Access* allow `0.0.0.0/0` (Render's free instances have no fixed address, so the password is your protection). Copy the connection string and add the database name: `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/veritrust`. URL-encode special characters in the password.
2. **A separate Gemini key for the demo.** Create it in Google AI Studio under a new project and leave billing off, so abuse can never reach your development key or your wallet.
3. **Push the repository to GitHub.** Make sure no real key is committed.
4. **Render.** Choose *New, Blueprint*, pick your repository, and Render reads `render.yaml`. Enter `MONGODB_URI` and `GEMINI_API_KEY` when asked (Render only asks when the Blueprint is first created; afterwards change them under the service's *Environment* tab).
5. **Check it.** After the first build, open `https://<your-service>.onrender.com/api/health`. It should show `"ok": true` and `"demoOnly": true`. Then open the site and press **Load Demo**.

Render's free web services spin down after about 15 minutes without traffic, and the next request can take up to a minute while the service restarts. Free instance hours are limited per month; check Render's current documentation for the exact terms.

## Known limitations

- An LLM acts as the fact-checker, so it can still misjudge a borderline claim. The server-side guardrails limit this but do not remove it.
- A premise is only flagged as false when the document explicitly contradicts it. When the document is silent, the app says so ("unverified") instead of guessing.
- One document at a time; no login or per-user data; scanned PDFs are not supported.
- A question takes roughly 5 to 20 seconds because four model calls run in sequence.
- Retrieval returns 5 chunks, so evidence outside them is not seen.
- The test questions are few (61 in total) and were written by the author.

## Troubleshooting

- **"Cannot reach the VeriTrust server"**: the API is not running or MongoDB is down; check the server terminal.
- **"GEMINI_API_KEY is not set"**: add it to `server/.env` and restart.
- **"Gemini daily quota is used up"**: the free tier has a daily request limit that resets about midnight Pacific time. Wait, or use a billed key. A full evaluation suite uses about 120 requests.
- **429 from Gemini** (without the daily-quota message): a per-minute limit; wait a minute and retry, or raise `--delay` for evaluation runs.
- **Scanned PDF returns "No readable text"**: run OCR first; `pdf-parse` only reads embedded text.

## License

MIT. See [LICENSE](LICENSE).
