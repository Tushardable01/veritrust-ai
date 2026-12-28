import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { interpretChecks, labelPremises, premiseSentence, selectPremises, unverifiedSentences } from "../services/pipeline.js";
import { chunkPages } from "../services/chunker.js";
import { DEMO } from "../data/demo.js";

const P = (claim, about) => ({ claim, about });

describe("selectPremises (step 1 filtering)", () => {
  it("keeps claims about the subject matter", () => {
    assert.deepEqual(selectPremises({ premises: [P("Python 3.12 removed the GIL.", "SUBJECT_MATTER")] }), ["Python 3.12 removed the GIL."]);
  });

  it("drops background claims about the user's setup", () => {
    const out = { premises: [P("There are multiple CPU cores available.", "USER_SITUATION"), P("There is CPU-bound work to be performed.", "USER_SITUATION")] };
    assert.deepEqual(selectPremises(out), []);
  });

  it("drops trivial claims that contain no number", () => {
    assert.deepEqual(selectPremises({ premises: [P("Wine is a form of alcohol.", "TRIVIAL")] }), []);
  });

  it("rescues a mislabelled claim that contains a concrete number", () => {
    assert.deepEqual(selectPremises({ premises: [P("The home office stipend is $1,000.", "USER_SITUATION")] }), ["The home office stipend is $1,000."]);
  });

  it("still drops numeric claims that are plainly about the user", () => {
    assert.deepEqual(selectPremises({ premises: [P("The user has a 5-hour flight.", "USER_SITUATION")] }), []);
  });

  it("drops self-claims even when they are labelled as subject matter", () => {
    for (const claim of ["The user has CPU-bound code.", "I have a slow laptop.", "My servers run Python 3.12.", "We use threads heavily."]) {
      assert.deepEqual(selectPremises({ premises: [P(claim, "SUBJECT_MATTER")] }), [], claim);
    }
  });

  it("does not mistake real claims for self-claims", () => {
    for (const claim of ["I/O releases the GIL.", "User-defined functions release the GIL."]) {
      assert.deepEqual(selectPremises({ premises: [P(claim, "SUBJECT_MATTER")] }), [claim]);
    }
  });

  it("accepts plain strings and ignores malformed input", () => {
    assert.deepEqual(selectPremises({ premises: ["PyPy removed the GIL years ago."] }), ["PyPy removed the GIL years ago."]);
    assert.deepEqual(selectPremises({ premises: "nope" }), []);
    assert.deepEqual(selectPremises(null), []);
    assert.deepEqual(selectPremises({ premises: [{ claim: "Costs 5 dollars." }] }), []);
  });

  it("returns at most five premises", () => {
    const premises = Array.from({ length: 8 }, (_, i) => P(`Claim number ${i}.`, "SUBJECT_MATTER"));
    assert.equal(selectPremises({ premises }).length, 5);
  });
});

describe("labelPremises", () => {
  it("reports every claim with its label and whether it was kept", () => {
    const labels = labelPremises({ premises: [P("The warranty lasts 3 years.", "TRIVIAL"), P("There are cores.", "USER_SITUATION"), P("Plans include X.", "SUBJECT_MATTER")] });
    assert.deepEqual(labels.map((l) => l.kept), [true, false, true]);
    assert.deepEqual(labels.map((l) => l.about), ["TRIVIAL", "USER_SITUATION", "SUBJECT_MATTER"]);
  });
});

describe("interpretChecks (step 3 guardrails)", () => {
  const chunks = [{ chunkId: "c1", content: "Alpha." }, { chunkId: "c2", content: "Beta." }];
  const check = (claim, verdict, evidenceChunkId = "", explanation = "") => ({ claim, verdict, evidenceChunkId, explanation });

  it("flags a contradicted premise that points at a real chunk", () => {
    const r = interpretChecks({ checks: [check("A", "CONTRADICTED", "c1", "Not so.")] }, chunks);
    assert.equal(r.hasFalsePremise, true);
    assert.equal(r.userClaim, "A");
    assert.equal(r.correction, "Not so.");
    assert.equal(r.evidenceChunkId, "c1");
  });

  it("does not flag a contradiction whose evidence id is not a retrieved chunk", () => {
    const r = interpretChecks({ checks: [check("A", "CONTRADICTED", "zzz", "x")] }, chunks);
    assert.equal(r.hasFalsePremise, false);
    assert.deepEqual(r.unverifiedPremises, ["A"]);
  });

  it("does not flag a contradiction that has no explanation", () => {
    const r = interpretChecks({ checks: [check("A", "CONTRADICTED", "c1", "")] }, chunks);
    assert.equal(r.hasFalsePremise, false);
    assert.equal(r.unverifiedPremises.length, 1);
  });

  it("treats a supported premise with evidence as clean", () => {
    const r = interpretChecks({ checks: [check("A", "SUPPORTED", "c2")] }, chunks);
    assert.equal(r.hasFalsePremise, false);
    assert.deepEqual(r.unverifiedPremises, []);
  });

  it("respects a NOT_FOUND verdict as unverified", () => {
    const r = interpretChecks({ checks: [check("B", "NOT_FOUND")] }, chunks);
    assert.deepEqual(r.unverifiedPremises, ["B"]);
  });

  it("reports the first contradiction and keeps the unverified ones", () => {
    const r = interpretChecks({ checks: [check("S", "SUPPORTED", "c1"), check("X", "CONTRADICTED", "c2", "Fix X."), check("N", "NOT_FOUND")] }, chunks);
    assert.equal(r.userClaim, "X");
    assert.deepEqual(r.unverifiedPremises, ["N"]);
  });

  it("lists at most three unverified premises", () => {
    const r = interpretChecks({ checks: ["a", "b", "c", "d", "e"].map((c) => check(c, "NOT_FOUND")) }, chunks);
    assert.equal(r.unverifiedPremises.length, 3);
  });

  it("keeps both the model's verdict and the final verdict, so a downgrade is visible", () => {
    const r = interpretChecks({ checks: [check("Totally unrelated claim here.", "SUPPORTED", "")] }, chunks);
    assert.deepEqual(r.checks, [{ claim: "Totally unrelated claim here.", verdict: "NOT_FOUND", modelVerdict: "SUPPORTED" }]);
  });

  it("copes with garbage from the model", () => {
    for (const out of [{ checks: "nope" }, {}, null, { checks: [null, 5, {}] }]) {
      const r = interpretChecks(out, chunks);
      assert.equal(r.hasFalsePremise, false);
      assert.deepEqual(r.unverifiedPremises, []);
    }
  });

  describe("recovering a SUPPORTED verdict whose chunk id is missing", () => {
    const real = chunkPages([{ page: 1, text: DEMO.text }]).map((c, i) => ({ chunkId: `id${i}`, content: c.content }));

    it("finds the chunk that contains the claim's wording", () => {
      for (const evidenceChunkId of ["", "garbled-id"]) {
        const r = interpretChecks({ checks: [check("Python 3.14 features a free-threaded build option.", "SUPPORTED", evidenceChunkId)] }, real);
        assert.deepEqual(r.unverifiedPremises, [], `evidence id: "${evidenceChunkId}"`);
        assert.equal(r.checks[0].verdict, "SUPPORTED");
      }
    });

    it("does not rescue a claim the document never mentions", () => {
      const r = interpretChecks({ checks: [check("PyPy removed the GIL years ago.", "SUPPORTED", "")] }, real);
      assert.deepEqual(r.unverifiedPremises, ["PyPy removed the GIL years ago."]);
    });

    it("never rescues a NOT_FOUND or CONTRADICTED verdict", () => {
      const notFound = interpretChecks({ checks: [check("Python 3.14 features a free-threaded build option.", "NOT_FOUND")] }, real);
      assert.equal(notFound.unverifiedPremises.length, 1);
      const contradicted = interpretChecks({ checks: [check("Python 3.12 removed the GIL.", "CONTRADICTED", "", "It did not.")] }, real);
      assert.equal(contradicted.hasFalsePremise, false);
    });
  });
});

describe("sentences the system writes itself", () => {
  it("restates the user's assumption as a CONTRADICTED sentence that cites the evidence", () => {
    const s = premiseSentence({ userClaim: "Python 3.12 completely removed the GIL.", correction: "It still has a GIL.", evidenceChunkId: "c9" });
    assert.equal(s.text, "You assumed that Python 3.12 completely removed the GIL.");
    assert.equal(s.status, "CONTRADICTED");
    assert.equal(s.citationChunkId, "c9");
    assert.match(s.reasoning, /It still has a GIL\./);
  });

  it("writes an uncited INFERRED notice per unverified assumption, at most two", () => {
    const sentences = unverifiedSentences({ unverifiedPremises: ["PyPy removed the GIL.", "Ruby dropped its lock.", "A third claim."] });
    assert.equal(sentences.length, 2);
    for (const s of sentences) {
      assert.equal(s.status, "INFERRED");
      assert.equal(s.citationChunkId, null);
    }
  });

  it("lowercases common opening words mid-sentence but keeps names capitalised", () => {
    const text = (claim) => unverifiedSentences({ unverifiedPremises: [claim] })[0].text;
    assert.equal(text("Some portion of the bill is paid."), "The document does not confirm that some portion of the bill is paid.");
    assert.equal(text("There is a cash bonus."), "The document does not confirm that there is a cash bonus.");
    assert.equal(text("Python 3.12 removed the GIL."), "The document does not confirm that Python 3.12 removed the GIL.");
    assert.equal(text("PyPy removed the GIL."), "The document does not confirm that PyPy removed the GIL.");
    assert.equal(text("NumPy releases the GIL."), "The document does not confirm that NumPy releases the GIL.");
  });

  it("returns nothing when there is nothing unverified", () => {
    assert.deepEqual(unverifiedSentences({ unverifiedPremises: [] }), []);
    assert.deepEqual(unverifiedSentences({}), []);
  });
});
