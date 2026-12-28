import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { chunkPages } from "../services/chunker.js";
import { DEMO } from "../data/demo.js";
import { HELDOUT_DOC } from "../eval/heldout.js";

const MAX = 650;
const squash = (s) => s.replace(/\s+/g, "");
const one = (text, page = 1) => chunkPages([{ page, text }]);

describe("chunkPages", () => {
  for (const [name, text] of [
    ["demo document", DEMO.text],
    ["held-out document", HELDOUT_DOC.text],
  ]) {
    it(`keeps every chunk within the size limit (${name})`, () => {
      for (const chunk of one(text)) assert.ok(chunk.content.length <= MAX, `chunk ${chunk.chunkIndex} has ${chunk.content.length} characters`);
    });

    it(`loses no text (${name})`, () => {
      const rebuilt = one(text).map((c) => c.content).join("");
      assert.equal(squash(rebuilt), squash(text));
    });

    it(`never ends a chunk on a bare markdown heading (${name})`, () => {
      for (const chunk of one(text)) {
        const lastLine = chunk.content.split("\n").filter(Boolean).at(-1);
        assert.ok(!/^#{1,6}\s/.test(lastLine), `chunk ${chunk.chunkIndex} ends with a heading: ${lastLine}`);
      }
    });
  }

  it("numbers chunks from zero without gaps", () => {
    const chunks = one(HELDOUT_DOC.text);
    assert.deepEqual(chunks.map((c) => c.chunkIndex), chunks.map((_, i) => i));
  });

  it("produces enough chunks that retrieval has to choose (held-out document)", () => {
    assert.ok(one(HELDOUT_DOC.text).length >= 10);
  });

  it("does not split version numbers such as 3.12 at the dot", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Version 3.${i} was released in 20${10 + i} and still supports legacy mode.`).join(" ");
    const chunks = one(text);
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) {
      assert.match(chunk.content, /^Version 3\.\d+ /, `chunk starts mid-sentence: ${chunk.content.slice(0, 30)}`);
      assert.match(chunk.content, /legacy mode\.$/, `chunk ends mid-sentence: ${chunk.content.slice(-30)}`);
    }
  });

  it("hard-splits a single sentence that is longer than the limit", () => {
    const chunks = one("word ".repeat(400).trim());
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) assert.ok(chunk.content.length <= MAX);
  });

  it("merges short paragraphs and reports the paragraph range", () => {
    const [chunk, ...rest] = one("First short paragraph.\n\nSecond short paragraph.");
    assert.equal(rest.length, 0);
    assert.equal(chunk.paragraph, "1–2");
    assert.match(chunk.content, /First short paragraph\.\n\nSecond short paragraph\./);
  });

  it("keeps the page number and never merges across pages", () => {
    const chunks = chunkPages([
      { page: 1, text: "Alpha on page one.\n\nBeta on page one." },
      { page: 2, text: "Gamma on page two." },
    ]);
    assert.deepEqual(chunks.map((c) => c.page), [1, 2]);
    assert.equal(chunks[1].paragraph, "3");
  });

  it("returns nothing for empty or whitespace-only input", () => {
    assert.deepEqual(one("   \n\n \t "), []);
    assert.deepEqual(chunkPages([]), []);
  });
});
