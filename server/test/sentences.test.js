import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeTrustScore, normalizeSentences } from "../services/pipeline.js";
import { chunkPages } from "../services/chunker.js";
import { HttpError } from "../utils/http.js";
import { DEMO } from "../data/demo.js";
import { HELDOUT_DOC } from "../eval/heldout.js";

const toChunks = (text, prefix) => chunkPages([{ page: 1, text }]).map((c, i) => ({ chunkId: `${prefix}${i}`, chunkIndex: i, content: c.content }));
const held = toChunks(HELDOUT_DOC.text, "h");
const py = toChunks(DEMO.text, "p");
const idOf = (set, fragment) => set.find((c) => c.content.includes(fragment)).chunkId;
const internet = idOf(held, "home internet costs");
const travel = idOf(held, "economy class");

const S = (text, status, cite = "", confidenceScore = 0.9) => ({ text, status, citationChunkId: cite, confidenceScore, reasoning: "r" });
const run = (sentences, set) => normalizeSentences({ sentences }, set);
const first = (sentence, set) => run([sentence], set)[0];

describe("normalizeSentences (step 4 guardrails)", () => {
  it("keeps a correct VERIFIED sentence with a correct citation", () => {
    const r = first(S("The company reimburses home internet costs up to $50 per month.", "VERIFIED", internet), held);
    assert.equal(r.status, "VERIFIED");
    assert.equal(r.citationChunkId, internet);
  });

  it("repairs a VERIFIED sentence whose citation is missing", () => {
    const r = first(S("The company reimburses home internet costs up to $50 per month.", "VERIFIED", ""), held);
    assert.equal(r.status, "VERIFIED");
    assert.equal(r.citationChunkId, internet);
    assert.match(r.reasoning, /Citation set to chunk/);
  });

  it("re-points a citation that names the wrong chunk", () => {
    const r = first(S("The company reimburses home internet costs up to $50 per month.", "VERIFIED", travel), held);
    assert.equal(r.status, "VERIFIED");
    assert.equal(r.citationChunkId, internet);
  });

  it("recovers most of a real answer whose citations were all missing (regression: h-ne-04 scored 15%)", () => {
    const answer = run(
      [
        S("The company reimburses home internet costs up to $50 per month.", "VERIFIED"),
        S("You must submit a receipt in order to receive this reimbursement.", "VERIFIED"),
        S("Reimbursement is paid together with the next monthly payroll after the receipt is approved.", "VERIFIED"),
        S("Employees are responsible for selecting a plan that meets video call speed requirements.", "VERIFIED"),
      ],
      held
    );
    assert.ok(answer.filter((s) => s.status === "VERIFIED" && s.citationChunkId === internet).length >= 3);
  });

  it("downgrades a sentence whose number is wrong, even with the right chunk cited", () => {
    const r = first(S("The company reimburses home internet costs up to $80 per month.", "VERIFIED", internet), held);
    assert.equal(r.status, "INFERRED");
    assert.ok(r.confidenceScore <= 0.5);
    assert.match(r.reasoning, /number/);
  });

  it("does not repair a fabricated sentence that merely reuses the document's wording", () => {
    const r = first(S("The company reimburses gym memberships up to $100 per month.", "VERIFIED", ""), held);
    assert.equal(r.status, "INFERRED");
    assert.equal(r.citationChunkId, null);
  });

  it("treats 5,000 and 5000 as the same number", () => {
    const r = first(S("A director can approve expenses up to 5000.", "VERIFIED", idOf(held, "A director can approve")), held);
    assert.equal(r.status, "VERIFIED");
  });

  it("downgrades a version number that appears nowhere in the document", () => {
    const r = first(S("Python 3.15 still has a GIL in the default build.", "VERIFIED", idOf(py, "Python 3.12, released")), py);
    assert.equal(r.status, "INFERRED");
  });

  it("accepts a true statement that lives in a different chunk than the one cited", () => {
    const r = first(S("Python 3.11 still has a GIL in the default build.", "VERIFIED", idOf(py, "Python 3.12, released")), py);
    assert.equal(r.status, "VERIFIED");
    assert.equal(r.citationChunkId, idOf(py, "Quick reference"));
  });

  it("leaves INFERRED and CONTRADICTED sentences and their citations alone", () => {
    const inferred = first(S("Remote workers probably save on commuting.", "INFERRED", internet, 0.6), held);
    assert.equal(inferred.status, "INFERRED");
    assert.equal(inferred.citationChunkId, internet);
    const contradicted = first(S("This conflicts with the source.", "CONTRADICTED", travel), held);
    assert.equal(contradicted.status, "CONTRADICTED");
    assert.equal(contradicted.citationChunkId, travel);
  });

  it("accepts a chunk id wrapped in the prompt's own label", () => {
    const r = first(S("The company reimburses home internet costs up to $50 per month.", "VERIFIED", `[CHUNK_ID: ${internet}]`), held);
    assert.equal(r.citationChunkId, internet);
  });

  it("turns an unknown status into INFERRED and clamps confidence to 0..1", () => {
    assert.equal(first(S("Some sentence here.", "MAYBE"), held).status, "INFERRED");
    assert.equal(first(S("Some sentence here.", "INFERRED", "", 7), held).confidenceScore, 1);
    assert.equal(first(S("Some sentence here.", "INFERRED", "", -3), held).confidenceScore, 0);
    assert.equal(first(S("Some sentence here.", "INFERRED", "", "abc"), held).confidenceScore, 0);
  });

  it("skips empty sentences and rejects an answer with none", () => {
    assert.equal(run([S("   ", "VERIFIED"), S("Real sentence about internet costs.", "INFERRED")], held).length, 1);
    assert.throws(() => run([], held), HttpError);
    assert.throws(() => normalizeSentences({}, held), (err) => err instanceof HttpError && err.status === 502);
  });
});

describe("computeTrustScore", () => {
  const chunks = [{ chunkId: "a", score: 1 }, { chunkId: "b", score: 0.8 }, { chunkId: "n", score: -0.4 }];
  const sentence = (status, confidenceScore, citationChunkId) => ({ status, confidenceScore, citationChunkId });

  it("gives 100 for a fully confident, perfectly matched, verified answer", () => {
    assert.equal(computeTrustScore([sentence("VERIFIED", 1, "a")], chunks), 100);
  });

  it("scales a verified sentence by confidence and by retrieval match", () => {
    assert.equal(computeTrustScore([sentence("VERIFIED", 0.9, "b")], chunks), 81); // 0.9 x (0.5 + 0.5 x 0.8)
  });

  it("counts an inferred sentence at 60% and an uncited one at half weight", () => {
    assert.equal(computeTrustScore([sentence("INFERRED", 1, "a")], chunks), 60);
    assert.equal(computeTrustScore([sentence("INFERRED", 1, null)], chunks), 30);
    assert.equal(computeTrustScore([sentence("INFERRED", 0.5, null)], chunks), 15);
  });

  it("gives nothing for a contradicted sentence", () => {
    assert.equal(computeTrustScore([sentence("CONTRADICTED", 1, "a")], chunks), 0);
  });

  it("averages across sentences", () => {
    assert.equal(computeTrustScore([sentence("VERIFIED", 1, "a"), sentence("CONTRADICTED", 1, "a")], chunks), 50);
  });

  it("returns 0 for an empty answer and ignores impossible match values", () => {
    assert.equal(computeTrustScore([], chunks), 0);
    assert.equal(computeTrustScore([sentence("VERIFIED", 1, "n")], chunks), 50); // negative similarity counts as 0
  });
});
