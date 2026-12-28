// The public-demo protections. The environment must be set before the app is imported, and `node --test`
// runs every test file in its own process, so this does not affect the other test files.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.DEMO_ONLY = "true";
process.env.DAILY_VERIFY_LIMIT = "2";
mongoose.set("bufferCommands", false); // with no database, a query fails at once instead of waiting 10 s

const { default: app } = await import("../app.js");

let server;
let base;
before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

const VALID_ID = "507f1f77bcf86cd799439011";

describe("demo-only mode", () => {
  it("announces itself on the health endpoint", async () => {
    const body = await (await fetch(`${base}/api/health`)).json();
    assert.equal(body.demoOnly, true);
  });

  it("refuses uploads, pasted text and deletes with 403", async () => {
    const form = new FormData();
    form.append("file", new Blob(["hello hello hello hello hello"], { type: "text/plain" }), "notes.txt");
    const upload = await fetch(`${base}/api/documents/upload`, { method: "POST", body: form });
    const text = await fetch(`${base}/api/documents/text`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "x".repeat(100) }) });
    const remove = await fetch(`${base}/api/documents/${VALID_ID}`, { method: "DELETE" });
    for (const res of [upload, text, remove]) {
      assert.equal(res.status, 403);
      assert.match((await res.json()).error, /public demo/i);
    }
  });
});

describe("daily verification cap", () => {
  const verify = () =>
    fetch(`${base}/api/chat/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: VALID_ID, prompt: "A perfectly valid question?" }) });

  it("lets the first requests through to the database, then refuses with 429", async () => {
    // The first two pass validation and the cap, and then fail at the (absent) database: 500, but a slot was used.
    assert.equal((await verify()).status, 500);
    assert.equal((await verify()).status, 500);
    const third = await verify();
    assert.equal(third.status, 429);
    assert.match((await third.json()).error, /daily limit/i);
  });

  it("does not spend the cap on requests that fail validation", async () => {
    const bad = await fetch(`${base}/api/chat/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: "nope", prompt: "hello there" }) });
    assert.equal(bad.status, 400); // still 400, not 429, even though the cap is used up
  });
});
