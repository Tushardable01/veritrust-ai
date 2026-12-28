import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cosine, fuseRankings } from "../services/vectorSearch.js";

const hit = (id, score, extra = {}) => ({ _id: id, chunkIndex: Number(id.slice(1)) || 0, content: `content ${id}`, page: 1, paragraph: "1", score, ...extra });

describe("cosine", () => {
  it("is 1 for identical directions, 0 for orthogonal and -1 for opposite vectors", () => {
    assert.ok(Math.abs(cosine([1, 2, 3], [2, 4, 6]) - 1) < 1e-12);
    assert.equal(cosine([1, 0], [0, 1]), 0);
    assert.ok(Math.abs(cosine([1, 0], [-1, 0]) + 1) < 1e-12);
  });

  it("returns 0 instead of NaN for missing, mismatched or zero vectors", () => {
    assert.equal(cosine([1, 2], [1, 2, 3]), 0);
    assert.equal(cosine(null, [1]), 0);
    assert.equal(cosine([0, 0], [1, 1]), 0);
  });
});

describe("fuseRankings", () => {
  it("keeps a single ranking's order and applies the limit", () => {
    const fused = fuseRankings([[hit("c0", 0.9), hit("c1", 0.8), hit("c2", 0.7)]], 2);
    assert.deepEqual(fused.map((c) => c.chunkId), ["c0", "c1"]);
  });

  it("counts a chunk once when several queries find it, and ranks it higher", () => {
    const fused = fuseRankings([[hit("c1", 0.7), hit("c2", 0.9)], [hit("c2", 0.6), hit("c3", 0.5)]], 5);
    assert.equal(fused.filter((c) => c.chunkId === "c2").length, 1);
    assert.equal(fused[0].chunkId, "c2");
    assert.equal(fused.find((c) => c.chunkId === "c2").score, 0.9); // best similarity wins
  });

  it("does not let the question's matches crowd out evidence found by a premise", () => {
    const question = ["c1", "c2", "c3", "c4", "c5", "c6"].map((id, i) => hit(id, 0.9 - i * 0.01));
    const premise = [hit("c9", 0.6)];
    const fused = fuseRankings([question, premise], 5);
    assert.ok(fused.some((c) => c.chunkId === "c9"), "premise evidence was dropped");
    assert.equal(fused.length, 5);
  });

  it("rounds similarity to four decimals and fills in page and paragraph defaults", () => {
    const [chunk] = fuseRankings([[{ _id: "c1", chunkIndex: 0, content: "x", score: 0.123456789 }]], 5);
    assert.equal(chunk.score, 0.1235);
    assert.equal(chunk.page, 1);
    assert.equal(chunk.paragraph, "");
  });

  it("returns an empty list for no rankings", () => {
    assert.deepEqual(fuseRankings([], 5), []);
    assert.deepEqual(fuseRankings([[]], 5), []);
  });
});
