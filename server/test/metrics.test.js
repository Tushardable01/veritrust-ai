import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { consistency, outcomeOf, problems, summarize, toMarkdown } from "../eval/metrics.js";

const rec = (id, type, o = {}) => ({ id, type, prompt: `prompt ${id}`, round: 1, flagged: false, unverified: false, evidenceOk: false, abstained: false, trustScore: 80, latencyMs: 4000, premiseCheck: {}, ...o });

describe("summarize", () => {
  const results = [
    rec("a", "false_premise", { flagged: true, evidenceOk: true }),
    rec("b", "false_premise", { flagged: true, evidenceOk: true }),
    rec("c", "false_premise"), // missed
    rec("d", "false_premise", { flagged: true, evidenceOk: false }), // flagged, wrong chunk
    rec("e", "neutral"),
    rec("f", "neutral", { flagged: true }), // false alarm
    rec("g", "true_premise"),
    rec("h", "unverifiable", { unverified: true, abstained: true }),
    rec("i", "unverifiable"), // silent topic with no notice
    rec("j", "neutral", { error: "boom" }),
  ];
  const s = summarize(results);

  it("counts the confusion matrix and leaves out errored answers", () => {
    assert.deepEqual([s.tp, s.fn, s.fp, s.tn, s.errors, s.total], [3, 1, 1, 4, 1, 10]);
  });

  it("derives recall, precision, F1 and the false-alarm rate", () => {
    assert.equal(s.recall, 0.75);
    assert.equal(s.precision, 0.75);
    assert.equal(s.f1, 0.75);
    assert.equal(s.falseAlarmRate, 0.2);
  });

  it("measures evidence accuracy only over the premises that were flagged", () => {
    assert.ok(Math.abs(s.evidenceAccuracy - 2 / 3) < 1e-12);
  });

  it("measures unverifiable detection, noise and abstention", () => {
    assert.equal(s.unverifiableDetection, 0.5);
    assert.equal(s.abstainRate, 0.5);
    assert.equal(s.unverifiedNoise, 0); // none of the neutral and true-premise questions got an unverified notice
  });

  it("breaks the results down by question type", () => {
    assert.deepEqual(s.byType.false_premise, { n: 4, flagged: 3, unverified: 0 });
    assert.equal(s.byType.unverifiable.unverified, 1);
  });

  it("returns null, not NaN, when a rate has no denominator", () => {
    const empty = summarize([rec("x", "neutral")]);
    assert.equal(empty.recall, null);
    assert.equal(empty.precision, null);
    assert.equal(empty.f1, null);
    assert.equal(empty.evidenceAccuracy, null);
  });

  it("reports mean and 95th-percentile latency", () => {
    const timed = summarize([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => rec(`t${n}`, "neutral", { latencyMs: n * 1000 })));
    assert.equal(timed.meanLatencyMs, 5500);
    assert.equal(timed.p95LatencyMs, 10000);
  });
});

describe("outcomeOf, problems and consistency", () => {
  it("names the outcome of an answer", () => {
    assert.equal(outcomeOf(rec("a", "neutral", { flagged: true })), "flagged");
    assert.equal(outcomeOf(rec("a", "neutral", { unverified: true })), "unverified");
    assert.equal(outcomeOf(rec("a", "neutral")), "clean");
    assert.equal(outcomeOf(rec("a", "neutral", { error: "x" })), "error");
  });

  it("lists every kind of problem", () => {
    const kinds = problems([
      rec("a", "false_premise"),
      rec("b", "neutral", { flagged: true }),
      rec("c", "false_premise", { flagged: true, evidenceOk: false }),
      rec("d", "unverifiable"),
      rec("e", "true_premise", { unverified: true }),
      rec("f", "false_premise", { flagged: true, evidenceOk: true }), // fine
    ]).map((p) => p.kind);
    assert.deepEqual(kinds, ["Missed false premise", "False alarm", "Flagged, but cited the wrong chunk", "Missed unverifiable assumption", "Unnecessary 'unverified' notice"]);
  });

  it("measures how stable a question is across repeated runs", () => {
    const rows = consistency([
      rec("stable", "neutral", { round: 1, trustScore: 80 }),
      rec("stable", "neutral", { round: 2, trustScore: 90 }),
      rec("flip", "neutral", { round: 1, trustScore: 88 }),
      rec("flip", "neutral", { round: 2, unverified: true, trustScore: 41 }),
    ]);
    const stable = rows.find((r) => r.id === "stable");
    const flip = rows.find((r) => r.id === "flip");
    assert.equal(stable.stable, true);
    assert.equal(stable.trustSpread, 10);
    assert.equal(flip.stable, false);
    assert.deepEqual(flip.outcomes.sort(), ["clean", "unverified"]);
    assert.equal(flip.trustSpread, 47);
  });
});

describe("toMarkdown", () => {
  const results = [rec("a", "false_premise", { flagged: true, evidenceOk: true }), rec("b", "neutral")];
  const meta = { date: "2026-12-23", model: "m", embeddingModel: "e", repeat: 1, cases: 2, suite: "heldout" };

  it("writes the headline metrics and names the suite", () => {
    const md = toMarkdown(summarize(results), results, meta);
    assert.match(md, /Suite: heldout/);
    assert.match(md, /Detection rate \(recall\) \| 100\.0% \(1\/1\)/);
    assert.match(md, /None\. Every answer behaved as expected\./);
  });

  it("describes problems, with the run number when results were repeated", () => {
    const bad = [rec("a", "false_premise", { round: 2 })];
    const md = toMarkdown(summarize(bad), bad, { ...meta, repeat: 3 }, [summarize([]), summarize(bad), summarize([])]);
    assert.match(md, /Missed false premise\*\* \(a, run 2\)/);
    assert.match(md, /Stability across 3 runs/);
  });

  it("warns when a run was cut short", () => {
    const md = toMarkdown(summarize(results), results, { ...meta, stoppedEarly: "12 of 30" });
    assert.match(md, /Incomplete run/);
  });
});
