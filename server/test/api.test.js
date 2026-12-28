// API tests that need no database and no Gemini key: every request below is rejected by input validation
// before any database or model call is made.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const postJson = (path, body) => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const VALID_ID = "507f1f77bcf86cd799439011";

describe("GET /api/health", () => {
  it("reports configuration without exposing secrets", async () => {
    const res = await fetch(`${base}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(typeof body.geminiConfigured, "boolean");
    assert.equal(typeof body.model, "string");
    assert.ok(!JSON.stringify(body).toLowerCase().includes("apikey"));
  });

  it("sends security headers", async () => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });
});

describe("routing and errors", () => {
  it("answers unknown API routes with JSON 404", async () => {
    const res = await fetch(`${base}/api/does-not-exist`);
    assert.equal(res.status, 404);
    assert.match((await res.json()).error, /not found/i);
  });

  it("answers malformed JSON with a 400, not a crash", async () => {
    const res = await fetch(`${base}/api/chat/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{not json" });
    assert.equal(res.status, 400);
    assert.equal(typeof (await res.json()).error, "string");
  });
});

describe("POST /api/chat/verify validation", () => {
  it("rejects a missing body and an invalid document id", async () => {
    for (const body of [{}, { prompt: "A fine question here" }, { documentId: "not-an-id", prompt: "A fine question here" }]) {
      const res = await postJson("/api/chat/verify", body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match((await res.json()).error, /document id/i);
    }
  });

  it("rejects prompts that are too short, too long or not text", async () => {
    for (const prompt of ["hi", "x".repeat(2001), 12345, null]) {
      const res = await postJson("/api/chat/verify", { documentId: VALID_ID, prompt });
      assert.equal(res.status, 400, `prompt: ${String(prompt).slice(0, 10)}`);
      assert.match((await res.json()).error, /between 3 and 2000/);
    }
  });
});

describe("document routes validation", () => {
  it("rejects invalid ids on read and delete", async () => {
    for (const method of ["GET", "DELETE"]) {
      const res = await fetch(`${base}/api/documents/not-an-id`, { method });
      assert.equal(res.status, 400, method);
    }
  });

  it("rejects invalid ids on the stats and session routes", async () => {
    for (const path of ["/api/chat/stats/not-an-id", "/api/chat/sessions/not-an-id"]) {
      assert.equal((await fetch(base + path)).status, 400, path);
    }
  });

  it("rejects pasted text that is missing or too short", async () => {
    for (const body of [{}, { text: "too short" }, { text: 42 }]) {
      const res = await postJson("/api/documents/text", body);
      assert.equal(res.status, 400, JSON.stringify(body));
    }
  });

  it("rejects pasted text over the size limit", async () => {
    const res = await postJson("/api/documents/text", { text: "a".repeat(200_001) });
    assert.equal(res.status, 413);
  });

  it("rejects an upload request with no file", async () => {
    const res = await fetch(`${base}/api/documents/upload`, { method: "POST", body: new FormData() });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /no file/i);
  });

  it("rejects unsupported file types", async () => {
    const form = new FormData();
    form.append("file", new Blob(["MZ"], { type: "application/octet-stream" }), "virus.exe");
    const res = await fetch(`${base}/api/documents/upload`, { method: "POST", body: form });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /\.txt, \.md and \.pdf/);
  });
});
