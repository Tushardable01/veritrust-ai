// Usage (from the server folder):
//   npm run eval
//   node eval/run.js --suite=heldout     run the held-out suite (a different, fictional document)
//   node eval/run.js --repeat=3           run every question 3 times and report how stable the results are
//   node eval/run.js --limit=5            run only the first 5 cases
//   node eval/run.js --type=false_premise run one type only
//   node eval/run.js --delay=3000         wait 3 s between questions (default 1500)
//   node eval/run.js --keep               keep the verification sessions in the database
//
// Runs every case through the real 4-step pipeline and writes
// eval/results/latest.json and eval/results/REPORT.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { config } from "../config/env.js";
import { connectDB } from "../config/db.js";
import Document from "../models/Document.js";
import Chunk from "../models/Chunk.js";
import VerificationSession from "../models/VerificationSession.js";
import { ingestDocument } from "../services/ingest.js";
import { runVerification } from "../services/pipeline.js";
import { DEMO } from "../data/demo.js";
import { CASES } from "./cases.js";
import { HELDOUT_CASES, HELDOUT_DOC } from "./heldout.js";
import { consistency, summarize, toMarkdown } from "./metrics.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [key, value = "true"] = a.replace(/^--/, "").split("=");
    return [key, value];
  })
);

const SUITES = {
  demo: { doc: DEMO, cases: CASES },
  heldout: { doc: HELDOUT_DOC, cases: HELDOUT_CASES },
};
const suiteName = args.suite || "demo";
const suite = SUITES[suiteName];
if (!suite) {
  console.error(`Unknown suite "${suiteName}". Choose one of: ${Object.keys(SUITES).join(", ")}`);
  process.exit(1);
}
// The default suite keeps the original file names; other suites get a suffix so results never overwrite each other.
const suffix = suiteName === "demo" ? "" : `-${suiteName}`;

const delayMs = Number(args.delay) || 1500;
const repeat = Math.max(1, Math.floor(Number(args.repeat)) || 1);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ABSTAIN = /\b(does not|doesn't|do not|not) (mention|cover|contain|address|include|discuss|state)|no (information|mention)|not (mentioned|covered|addressed|specified|stated|available)/i;
const pct = (v) => (v == null ? "n/a" : `${(v * 100).toFixed(1)}%`);

let waitedMs = 0;

async function withBackoff(fn) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      const transient = err.status === 429 || /"code":\s*503|UNAVAILABLE|high demand/i.test(err.message ?? "");
      if (!transient || /daily quota/i.test(err.message ?? "") || attempt >= 4) throw err;
      const wait = 20_000 * attempt;
      console.log(`   temporary Gemini error, waiting ${wait / 1000}s...`);
      waitedMs += wait;
      await sleep(wait);
    }
  }
}

async function getDocument(spec) {
  let doc = await Document.findOne({ fileName: spec.fileName });
  if (doc && !(await Chunk.exists({ documentId: doc._id }))) {
    await Document.deleteOne({ _id: doc._id });
    doc = null;
  }
  return doc ?? ingestDocument({ title: spec.title, fileName: spec.fileName, pages: [{ page: 1, text: spec.text }] });
}

async function main() {
  if (!config.geminiApiKey) {
    console.error("GEMINI_API_KEY is not set in server/.env");
    process.exit(1);
  }

  let cases = suite.cases;
  if (args.type) cases = cases.filter((c) => c.type === args.type);
  if (args.limit) cases = cases.slice(0, Number(args.limit));
  if (!cases.length) {
    console.error("No test cases match those options.");
    process.exit(1);
  }

  await connectDB();
  try {
    const doc = await getDocument(suite.doc);
    const documentId = String(doc._id);
    const chunkText = new Map((await Chunk.find({ documentId: doc._id }).lean()).map((c) => [String(c._id), c.content]));

    const total = cases.length * repeat;
    console.log(`Suite "${suiteName}": ${cases.length} questions${repeat > 1 ? ` x ${repeat} runs` : ""} with ${config.geminiModel}`);
    if (total > 40) console.log(`That is ${total} answers (about ${Math.round((total * (delayMs / 1000 + 9)) / 60)} minutes). Press Ctrl+C to stop.`);
    console.log("");

    const results = [];
    let n = 0;
    let quotaStreak = 0;
    let stopped = false;

    for (let round = 1; round <= repeat && !stopped; round += 1) {
      for (const c of cases) {
        n += 1;
        const started = Date.now();
        waitedMs = 0;
        const record = { id: c.id, type: c.type, prompt: c.prompt, round };
        try {
          const out = await withBackoff(() => runVerification({ documentId, userPrompt: c.prompt }));
          const check = out.premiseCheck;
          const cited = chunkText.get(check.evidenceChunkId) ?? "";
          Object.assign(record, {
            flagged: check.hasFalsePremise,
            unverified: (check.unverifiedPremises ?? []).length > 0,
            evidenceOk: check.hasFalsePremise && (c.evidence ?? []).some((phrase) => cited.toLowerCase().includes(phrase.toLowerCase())),
            citedExcerpt: check.hasFalsePremise ? cited.replace(/\s+/g, " ").slice(0, 140) : null,
            expectedEvidence: c.evidence ?? null,
            abstained: ABSTAIN.test(out.sentences.map((s) => s.text).join(" ")),
            trustScore: out.trustScore,
            premiseCheck: check,
            premiseLabels: out.premiseLabels,
            answer: out.sentences.map((s) => `[${s.status}] ${s.text}`),
            sentences: out.sentences,
            sessionId: out.sessionId,
          });
        } catch (err) {
          record.error = err.message;
        }
        record.latencyMs = Date.now() - started - waitedMs;
        results.push(record);

        const expected = c.type === "false_premise" ? "flagged" : c.type === "unverifiable" ? "unverified" : "clean";
        const actual = record.flagged ? "flagged" : record.unverified ? "unverified" : "clean";
        const mark = record.error ? "!" : actual === expected ? "ok" : "XX";
        const detail = record.error ? record.error.slice(0, 70) : `${actual.padEnd(10)} trust ${record.trustScore}%`;
        const runTag = repeat > 1 ? `r${round} ` : "";
        console.log(`${String(n).padStart(3)}/${total} [${mark}] ${runTag}${c.id}  ${c.type.padEnd(13)} ${detail}  ${(record.latencyMs / 1000).toFixed(1)}s`);

        quotaStreak = record.error && /quota|rate limit/i.test(record.error) ? quotaStreak + 1 : 0;
        if (quotaStreak >= 3) {
          stopped = true;
          console.log("\nStopping: Gemini rejected 3 questions in a row. This is usually the daily quota (it resets about midnight Pacific time).");
          console.log("Wait, or switch GEMINI_MODEL in server/.env, then run again.");
          break;
        }
        if (n < total) await sleep(delayMs);
      }
    }

    if (results.every((r) => r.error)) {
      console.log("\nNo question was answered, so no report was written (your earlier results are untouched).");
      return;
    }

    const summary = summarize(results);
    const perRound = Array.from({ length: repeat }, (_, i) => summarize(results.filter((r) => r.round === i + 1)));
    const meta = { date: new Date().toISOString().slice(0, 10), model: config.geminiModel, embeddingModel: config.embeddingModel, repeat, cases: cases.length, suite: suiteName, stoppedEarly: stopped ? `${n} of ${total}` : null };

    fs.mkdirSync(path.join(here, "results"), { recursive: true });
    fs.writeFileSync(path.join(here, "results", `latest${suffix}.json`), JSON.stringify({ meta, summary, perRound, results }, null, 2));
    fs.writeFileSync(path.join(here, "results", `REPORT${suffix}.md`), toMarkdown(summary, results, meta, perRound));

    console.log(`\n--- Summary${repeat > 1 ? ` (all ${repeat} runs pooled)` : ""} ---`);
    console.log(`Detection rate : ${pct(summary.recall)} (${summary.tp}/${summary.tp + summary.fn})`);
    console.log(`False-alarm    : ${pct(summary.falseAlarmRate)} (${summary.fp}/${summary.fp + summary.tn})`);
    console.log(`Precision / F1 : ${pct(summary.precision)} / ${pct(summary.f1)}`);
    console.log(`Evidence acc.  : ${pct(summary.evidenceAccuracy)}`);
    console.log(`Unverifiable   : ${pct(summary.unverifiableDetection)} detected, ${pct(summary.unverifiedNoise)} noise on clean questions`);
    console.log(`Errors         : ${summary.errors}`);

    if (repeat > 1) {
      console.log("\n--- Per run ---");
      perRound.forEach((p, i) => {
        console.log(`Run ${i + 1}: detection ${p.tp}/${p.tp + p.fn}, false alarms ${p.fp}/${p.fp + p.tn}, unverifiable ${pct(p.unverifiableDetection)}, noise ${pct(p.unverifiedNoise)}, errors ${p.errors}`);
      });
      const comparable = consistency(results).filter((r) => r.runs >= 2);
      const unstable = comparable.filter((r) => !r.stable);
      console.log(`\nSame outcome in every run: ${comparable.length - unstable.length} of ${comparable.length} questions`);
      for (const r of unstable) console.log(`  changed: ${r.id} (${r.outcomes.join(" / ")})`);
    }
    console.log(`\nFull report: server/eval/results/REPORT${suffix}.md`);

    // Keep the demo document's stats clean: remove the sessions this run created.
    if (!args.keep) {
      const ids = results.map((r) => r.sessionId).filter(Boolean);
      await VerificationSession.deleteMany({ _id: { $in: ids } });
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
