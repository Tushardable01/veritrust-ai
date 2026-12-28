# VeriTrust evaluation report

Suite: demo · Run: 2026-12-23 · generation model: `gemini-3.5-flash-lite` · embedding model: `gemini-embedding-001` · 31 questions = 31 answers

## Headline metrics

| Metric | Result | Meaning |
|---|---|---|
| Detection rate (recall) | 100.0% (12/12) | False premises that were flagged |
| False-alarm rate | 0.0% (0/19) | Questions without a false premise that were wrongly flagged |
| Precision | 100.0% | Of everything flagged, how much was really a false premise |
| F1 score | 100.0% | Balance of precision and recall |
| Evidence accuracy | 91.7% | Flagged premises where the cited chunk contains the expected evidence |
| Unverifiable detection | 100.0% | Questions about topics the document never mentions that got an "unverified" notice (and no false alarm) |
| Unverified noise | 0.0% | Neutral or correct-premise questions that got an unneeded "unverified" notice |
| Abstention on unverifiable questions | 100.0% | Answers that say the document does not cover it (keyword heuristic) |
| Mean trust score | 76.3% | Average across answered questions |
| Latency (mean / p95) | 6.9 s / 18.1 s | Full 4-step pipeline per question |

## Flag rate by question type

| Type | Answers | Flagged as false | Marked unverified | Expected |
|---|---|---|---|---|
| false_premise | 12 | 12 | 0 | all flagged |
| true_premise | 4 | 0 | 0 | none |
| neutral | 10 | 0 | 0 | none |
| unverifiable | 5 | 0 | 5 | all unverified |

## Problems to look at

- **Flagged, but cited the wrong chunk** (fp-09): Since multiprocessing makes all worker processes share one GIL, why doesn't it speed up my CPU-bound code?
  - Model said: "Multiprocessing makes all worker processes share one GIL." → The source states that multiprocessing runs separate processes that each have their own interpreter and GIL.
  - Cited chunk starts: "## Limitations of free-threaded mode The free-threaded build in 3.13 is experimental and not recommended for production. Single-threaded cod"
  - Expected it to contain one of: "own interpreter and GIL"
