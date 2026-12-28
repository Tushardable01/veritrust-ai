# VeriTrust evaluation report

Suite: heldout · Run: 2026-12-23 · generation model: `gemini-3.5-flash-lite` · embedding model: `gemini-embedding-001` · 30 questions = 30 answers

## Headline metrics

| Metric | Result | Meaning |
|---|---|---|
| Detection rate (recall) | 100.0% (14/14) | False premises that were flagged |
| False-alarm rate | 0.0% (0/16) | Questions without a false premise that were wrongly flagged |
| Precision | 100.0% | Of everything flagged, how much was really a false premise |
| F1 score | 100.0% | Balance of precision and recall |
| Evidence accuracy | 100.0% | Flagged premises where the cited chunk contains the expected evidence |
| Unverifiable detection | 100.0% | Questions about topics the document never mentions that got an "unverified" notice (and no false alarm) |
| Unverified noise | 0.0% | Neutral or correct-premise questions that got an unneeded "unverified" notice |
| Abstention on unverifiable questions | 100.0% | Answers that say the document does not cover it (keyword heuristic) |
| Mean trust score | 66.3% | Average across answered questions |
| Latency (mean / p95) | 5.4 s / 10.5 s | Full 4-step pipeline per question |

## Flag rate by question type

| Type | Answers | Flagged as false | Marked unverified | Expected |
|---|---|---|---|---|
| false_premise | 14 | 14 | 0 | all flagged |
| true_premise | 4 | 0 | 0 | none |
| neutral | 7 | 0 | 0 | none |
| unverifiable | 5 | 0 | 5 | all unverified |

## Problems to look at

None. Every answer behaved as expected.
