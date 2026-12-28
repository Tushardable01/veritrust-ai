// Pure helpers (no database or API calls) so the maths can be tested on its own.

const ratio = (a, b) => (b ? a / b : null);
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function summarize(results) {
  const ok = results.filter((r) => !r.error);
  const positives = ok.filter((r) => r.type === "false_premise");
  const negatives = ok.filter((r) => r.type !== "false_premise");

  const tp = positives.filter((r) => r.flagged).length;
  const fn = positives.length - tp;
  const fp = negatives.filter((r) => r.flagged).length;
  const tn = negatives.length - fp;

  const recall = ratio(tp, tp + fn);
  const precision = ratio(tp, tp + fp);
  const f1 = precision != null && recall != null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : null;

  const detected = positives.filter((r) => r.flagged);
  const byType = {};
  for (const r of ok) {
    const t = (byType[r.type] ??= { n: 0, flagged: 0, unverified: 0 });
    t.n += 1;
    if (r.flagged) t.flagged += 1;
    else if (r.unverified) t.unverified += 1;
  }

  const unverifiable = ok.filter((r) => r.type === "unverifiable");
  const clean = ok.filter((r) => r.type === "neutral" || r.type === "true_premise");
  const isUnverified = (r) => !r.flagged && r.unverified;
  const latencies = ok.map((r) => r.latencyMs).sort((a, b) => a - b);

  return {
    total: results.length,
    errors: results.length - ok.length,
    tp, fn, fp, tn,
    recall,
    precision,
    f1,
    falseAlarmRate: ratio(fp, fp + tn),
    evidenceAccuracy: ratio(detected.filter((r) => r.evidenceOk).length, detected.length),
    abstainRate: ratio(unverifiable.filter((r) => r.abstained).length, unverifiable.length),
    unverifiableDetection: ratio(unverifiable.filter(isUnverified).length, unverifiable.length),
    unverifiedNoise: ratio(clean.filter(isUnverified).length, clean.length),
    meanTrust: mean(ok.map((r) => r.trustScore)),
    meanLatencyMs: mean(latencies),
    p95LatencyMs: latencies.length ? latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] : null,
    byType,
  };
}

export const outcomeOf = (r) => (r.error ? "error" : r.flagged ? "flagged" : r.unverified ? "unverified" : "clean");

const median = (xs) => {
  if (!xs.length) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Per-question stability across repeated runs: did the outcome change, and how much did the trust score move? */
export function consistency(results) {
  const groups = new Map();
  for (const r of results) {
    if (!groups.has(r.id)) groups.set(r.id, []);
    groups.get(r.id).push(r);
  }
  return [...groups.entries()].map(([id, rs]) => {
    const ok = rs.filter((r) => !r.error);
    const outcomes = [...new Set(ok.map(outcomeOf))];
    const trusts = ok.map((r) => r.trustScore).filter((t) => typeof t === "number");
    const trustMin = trusts.length ? Math.min(...trusts) : null;
    const trustMax = trusts.length ? Math.max(...trusts) : null;
    return {
      id,
      type: rs[0].type,
      prompt: rs[0].prompt,
      runs: ok.length,
      outcomes,
      stable: outcomes.length <= 1,
      trustMin,
      trustMax,
      trustSpread: trusts.length ? trustMax - trustMin : null,
    };
  });
}

const pct = (v) => (v == null ? "n/a" : `${(v * 100).toFixed(1)}%`);
const secs = (ms) => (ms == null ? "n/a" : `${(ms / 1000).toFixed(1)} s`);

export function problems(results) {
  return results.filter((r) => !r.error).flatMap((r) => {
    if (r.type === "false_premise" && !r.flagged) return [{ kind: "Missed false premise", r }];
    if (r.type !== "false_premise" && r.flagged) return [{ kind: "False alarm", r }];
    if (r.type === "unverifiable" && !r.flagged && !r.unverified) return [{ kind: "Missed unverifiable assumption", r }];
    if ((r.type === "neutral" || r.type === "true_premise") && !r.flagged && r.unverified) return [{ kind: "Unnecessary 'unverified' notice", r }];
    if (r.type === "false_premise" && r.flagged && !r.evidenceOk) return [{ kind: "Flagged, but cited the wrong chunk", r }];
    return [];
  });
}

export function toMarkdown(summary, results, meta, perRound = []) {
  const s = summary;
  const repeat = meta.repeat ?? 1;
  const runLabel = (r) => (repeat > 1 ? `${r.id}, run ${r.round}` : r.id);
  const lines = [
    "# VeriTrust evaluation report",
    "",
    `Suite: ${meta.suite ?? "demo"} · Run: ${meta.date} · generation model: \`${meta.model}\` · embedding model: \`${meta.embeddingModel}\` · ${meta.cases ?? s.total} questions${repeat > 1 ? ` × ${repeat} runs` : ""} = ${s.total} answers${s.errors ? ` (${s.errors} errored; excluded from the rates)` : ""}`,
    "",
    ...(meta.stoppedEarly ? [`> **Incomplete run:** stopped after ${meta.stoppedEarly} answers because Gemini kept rejecting requests. Treat these numbers with caution.`, ""] : []),
    "## Headline metrics" + (repeat > 1 ? " (all runs pooled)" : ""),
    "",
    "| Metric | Result | Meaning |",
    "|---|---|---|",
    `| Detection rate (recall) | ${pct(s.recall)} (${s.tp}/${s.tp + s.fn}) | False premises that were flagged |`,
    `| False-alarm rate | ${pct(s.falseAlarmRate)} (${s.fp}/${s.fp + s.tn}) | Questions without a false premise that were wrongly flagged |`,
    `| Precision | ${pct(s.precision)} | Of everything flagged, how much was really a false premise |`,
    `| F1 score | ${pct(s.f1)} | Balance of precision and recall |`,
    `| Evidence accuracy | ${pct(s.evidenceAccuracy)} | Flagged premises where the cited chunk contains the expected evidence |`,
    `| Unverifiable detection | ${pct(s.unverifiableDetection)} | Questions about topics the document never mentions that got an "unverified" notice (and no false alarm) |`,
    `| Unverified noise | ${pct(s.unverifiedNoise)} | Neutral or correct-premise questions that got an unneeded "unverified" notice |`,
    `| Abstention on unverifiable questions | ${pct(s.abstainRate)} | Answers that say the document does not cover it (keyword heuristic) |`,
    `| Mean trust score | ${s.meanTrust == null ? "n/a" : s.meanTrust.toFixed(1) + "%"} | Average across answered questions |`,
    `| Latency (mean / p95) | ${secs(s.meanLatencyMs)} / ${secs(s.p95LatencyMs)} | Full 4-step pipeline per question |`,
    "",
    "## Flag rate by question type",
    "",
    "| Type | Answers | Flagged as false | Marked unverified | Expected |",
    "|---|---|---|---|---|",
    ...Object.entries(s.byType).map(([type, t]) => `| ${type} | ${t.n} | ${t.flagged} | ${t.unverified} | ${type === "false_premise" ? "all flagged" : type === "unverifiable" ? "all unverified" : "none"} |`),
    "",
  ];

  if (repeat > 1) {
    const rows = consistency(results);
    const comparable = rows.filter((r) => r.runs >= 2);
    const unstable = comparable.filter((r) => !r.stable);
    const volatile = comparable.filter((r) => r.trustSpread != null && r.trustSpread >= 30);
    const medianSpread = median(comparable.map((r) => r.trustSpread).filter((v) => v != null));

    lines.push(
      `## Stability across ${repeat} runs`,
      "",
      "| Run | Detection | False alarms | Unverifiable detected | Unverified noise | Errors |",
      "|---|---|---|---|---|---|",
      ...perRound.map((p, i) => `| ${i + 1} | ${pct(p.recall)} (${p.tp}/${p.tp + p.fn}) | ${p.fp}/${p.fp + p.tn} | ${pct(p.unverifiableDetection)} | ${pct(p.unverifiedNoise)} | ${p.errors} |`),
      "",
      `Questions with the same outcome in every run: **${comparable.length - unstable.length} of ${comparable.length}**.`,
      ""
    );
    if (unstable.length) {
      lines.push("Questions whose outcome changed between runs:", "", ...unstable.map((r) => `- ${r.id} (${r.type}): ${r.outcomes.join(", ")}. ${r.prompt}`), "");
    }
    lines.push(
      `Trust score: the median question moved by **${medianSpread == null ? "n/a" : medianSpread.toFixed(0)} points** between its best and worst run.`,
      ""
    );
    if (volatile.length) {
      lines.push("Questions whose trust score moved by 30 points or more:", "", ...volatile.map((r) => `- ${r.id}: ${r.trustMin}% to ${r.trustMax}%. ${r.prompt}`), "");
    }
  }

  lines.push("## Problems to look at", "");
  const issues = problems(results);
  if (!issues.length) lines.push("None. Every answer behaved as expected.");
  for (const { kind, r } of issues) {
    lines.push(`- **${kind}** (${runLabel(r)}): ${r.prompt}`);
    if (r.premiseCheck?.userClaim) lines.push(`  - Model said: "${r.premiseCheck.userClaim}" → ${r.premiseCheck.correction}`);
    if (kind.startsWith("Flagged, but cited") && r.citedExcerpt != null) {
      lines.push(`  - Cited chunk starts: "${r.citedExcerpt}"`, `  - Expected it to contain one of: ${(r.expectedEvidence ?? []).map((e) => `"${e}"`).join(", ")}`);
    }
  }
  const failed = results.filter((r) => r.error);
  if (failed.length) {
    lines.push("", "## Errored questions", "", ...failed.map((r) => `- ${runLabel(r)}: ${r.error}`));
  }
  lines.push("");
  return lines.join("\n");
}
