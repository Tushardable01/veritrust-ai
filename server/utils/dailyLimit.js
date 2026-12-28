/**
 * A counter that allows at most `limit` actions per UTC day (0 means unlimited).
 * It lives in memory, so it resets when the server restarts; that is acceptable for a demo cap.
 * `now` is injectable so tests can move the clock.
 */
export function createDailyLimit(limit, now = () => new Date()) {
  let day = null;
  let count = 0;
  return {
    take() {
      if (!limit) return { ok: true, remaining: Infinity };
      const today = now().toISOString().slice(0, 10);
      if (day !== today) {
        day = today;
        count = 0;
      }
      if (count >= limit) return { ok: false, remaining: 0 };
      count += 1;
      return { ok: true, remaining: limit - count };
    },
  };
}
