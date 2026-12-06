import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";
import { getFunctionName } from "convex/server";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const path = specifier === "./_generated/server" ? specifier + ".js" : specifier;
    return nextResolve(path, context);
  },
});
const { checkDueWatches } = await import("../convex/check.ts");
const { getAlerts, getDueWatchIds, getRecentAlerts, recordSnapshot } =
  await import("../convex/watches.ts");
hooks.deregister();

test("due watches use the active index and retain their individual cadences", async () => {
  const hour = 3600000;
  const now = 100 * hour;
  const watches = [
    { _id: "new", status: "active", cadenceMs: 24 * hour },
    { _id: "boundary", status: "active", cadenceMs: 6 * hour, lastCheckedAt: now - 6 * hour },
    { _id: "longer", status: "active", cadenceMs: 12 * hour, lastCheckedAt: now - 6 * hour },
    { _id: "paused", status: "paused", cadenceMs: 6 * hour },
  ];
  const db = {
    query(table) {
      assert.equal(table, "watches");
      return {
        async *withIndex(index, range) {
          assert.equal(index, "by_status");
          const status = range({ eq: (field, value) => {
            assert.equal(field, "status");
            return value;
          } });
          yield* watches.filter((watch) => watch.status === status);
        },
      };
    },
  };
  assert.deepEqual(await getDueWatchIds._handler({ db }, { now }), ["new", "boundary"]);
});

test("the dispatcher schedules each due ID exactly once in bounded batches", async () => {
  const watchIds = Array.from({ length: 56 }, (_, i) => String(i));
  const started = [];
  const pending = [];
  const ctx = {
    runQuery: async (ref, { now }) => {
      assert.equal(getFunctionName(ref), "watches:getDueWatchIds");
      assert.ok(Number.isFinite(now));
      return watchIds;
    },
    scheduler: {
      runAfter(delay, ref, { watchId }) {
        assert.equal(delay, 0);
        assert.equal(getFunctionName(ref), "check:checkWatch");
        started.push(watchId);
        return new Promise((resolve) => pending.push(resolve));
      },
    },
  };
  const dispatch = checkDueWatches._handler(ctx, {});
  for (const count of [25, 25, 6]) {
    await setImmediate();
    assert.equal(pending.length, count);
    for (const resolve of pending.splice(0)) resolve();
  }
  assert.deepEqual(await dispatch, { dispatched: watchIds.length });
  assert.deepEqual(started, watchIds);
});

test("a saved snapshot also updates the check state and clears stale errors", async () => {
  const writes = [];
  const db = {
    insert: async (...args) => writes.push(args),
    patch: async (...args) => writes.push(args),
  };
  const snapshot = { watchId: "watch", markdownHash: "hash", excerpt: "text", note: "Baseline snapshot." };
  assert.equal(await recordSnapshot._handler({ db }, { ...snapshot, status: "triggered" }), null);
  const { createdAt } = writes[0][1];
  assert.ok(Number.isFinite(createdAt));
  assert.deepEqual(writes, [
    ["snapshots", { ...snapshot, createdAt }],
    ["watch", { lastStatus: "triggered", lastCheckedAt: createdAt, lastError: undefined }],
  ]);
});

test("the dashboard reads the same newest eight alerts while existing history stays at 50", async () => {
  const alerts = Array.from({ length: 60 }, (_, i) => ({ _id: String(i) }));
  const db = {
    query(table) {
      assert.equal(table, "alerts");
      return {
        order(sort) {
          assert.equal(sort, "desc");
          return { take: async (count) => alerts.slice(0, count) };
        },
      };
    },
  };
  assert.deepEqual(await getRecentAlerts._handler({ db }, {}), alerts.slice(0, 8));
  assert.deepEqual(await getAlerts._handler({ db }, {}), alerts.slice(0, 50));
});
