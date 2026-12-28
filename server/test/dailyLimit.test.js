import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createDailyLimit } from "../utils/dailyLimit.js";

const clock = (iso) => {
  let t = new Date(iso);
  return { now: () => t, set: (next) => { t = new Date(next); } };
};

describe("createDailyLimit", () => {
  it("allows exactly `limit` actions per day and then refuses", () => {
    const limit = createDailyLimit(3, clock("2026-12-24T10:00:00Z").now);
    assert.deepEqual([limit.take().ok, limit.take().ok, limit.take().ok, limit.take().ok], [true, true, true, false]);
  });

  it("reports how many actions remain", () => {
    const limit = createDailyLimit(2, clock("2026-12-24T10:00:00Z").now);
    assert.equal(limit.take().remaining, 1);
    assert.equal(limit.take().remaining, 0);
    assert.equal(limit.take().remaining, 0);
  });

  it("starts again on the next UTC day", () => {
    const c = clock("2026-12-24T23:59:00Z");
    const limit = createDailyLimit(1, c.now);
    assert.equal(limit.take().ok, true);
    assert.equal(limit.take().ok, false);
    c.set("2026-12-25T00:01:00Z");
    assert.equal(limit.take().ok, true);
  });

  it("treats 0 as unlimited", () => {
    const limit = createDailyLimit(0, clock("2026-12-24T10:00:00Z").now);
    for (let i = 0; i < 1000; i += 1) assert.equal(limit.take().ok, true);
  });
});
