import {
  query,
  mutation,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api.js";

/* Explicit doc validators (convex 1.46 has no v.doc) — kept in sync with schema.ts. */
const watchDoc = v.object({
  _id: v.id("watches"),
  _creationTime: v.number(),
  url: v.string(),
  concern: v.string(),
  email: v.string(),
  cadenceMs: v.number(),
  status: v.union(v.literal("active"), v.literal("paused")),
  lastCheckedAt: v.optional(v.number()),
  lastStatus: v.optional(
    v.union(
      v.literal("ok"),
      v.literal("triggered"),
      v.literal("error"),
      v.literal("checking"),
    ),
  ),
  lastError: v.optional(v.string()),
  createdAt: v.number(),
});

const snapshotDoc = v.object({
  _id: v.id("snapshots"),
  _creationTime: v.number(),
  watchId: v.id("watches"),
  markdownHash: v.string(),
  excerpt: v.string(),
  createdAt: v.number(),
  note: v.optional(v.string()),
});

const alertDoc = v.object({
  _id: v.id("alerts"),
  _creationTime: v.number(),
  watchId: v.id("watches"),
  subject: v.string(),
  explanation: v.string(),
  sentAt: v.number(),
  status: v.union(v.literal("sent"), v.literal("failed")),
});

/* ---------------- Public API ---------------- */

export const listWatches = query({
  args: {},
  returns: v.array(watchDoc),
  handler: async (ctx) => {
    return await ctx.db.query("watches").order("desc").collect();
  },
});

export const getWatch = query({
  args: { watchId: v.id("watches") },
  returns: v.union(watchDoc, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.watchId);
  },
});

export const getSnapshots = query({
  args: { watchId: v.id("watches") },
  returns: v.array(snapshotDoc),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("snapshots")
      .withIndex("by_watch", (q) => q.eq("watchId", args.watchId))
      .order("desc")
      .take(50);
  },
});

export const getAlerts = query({
  args: { watchId: v.optional(v.id("watches")) },
  returns: v.array(alertDoc),
  handler: async (ctx, args) => {
    if (args.watchId) {
      return await ctx.db
        .query("alerts")
        .withIndex("by_watch", (q) => q.eq("watchId", args.watchId!))
        .order("desc")
        .take(50);
    }
    return await ctx.db.query("alerts").order("desc").take(50);
  },
});

export const getRecentAlerts = query({
  args: {},
  returns: v.array(alertDoc),
  handler: async (ctx) => {
    return await ctx.db.query("alerts").order("desc").take(8);
  },
});

export const getSetupStatus = query({
  args: {},
  returns: v.object({ inboxConfigured: v.boolean() }),
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", "agentmail_inbox_id"))
      .first();
    return { inboxConfigured: doc !== null };
  },
});

const CADENCES = [21600000, 43200000, 86400000] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const createWatch = mutation({
  args: {
    url: v.string(),
    concern: v.string(),
    email: v.string(),
    cadenceMs: v.number(),
  },
  returns: v.id("watches"),
  handler: async (ctx, args) => {
    let parsed: URL;
    try {
      parsed = new URL(args.url.trim());
    } catch {
      throw new Error("Please enter a valid http(s) URL.");
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Please enter a valid http(s) URL.");
    }
    if (!EMAIL_RE.test(args.email.trim())) {
      throw new Error("Please enter a valid email address.");
    }
    const concern = args.concern.trim();
    if (concern.length === 0) {
      throw new Error("Please describe your concern.");
    }
    if (
      args.cadenceMs !== CADENCES[0] &&
      args.cadenceMs !== CADENCES[1] &&
      args.cadenceMs !== CADENCES[2]
    ) {
      throw new Error("Invalid check cadence.");
    }

    const watchId = await ctx.db.insert("watches", {
      url: args.url.trim(),
      concern,
      email: args.email.trim(),
      cadenceMs: args.cadenceMs,
      status: "active",
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.check.sendConfirmEmail, {
      watchId,
    });
    return watchId;
  },
});

export const deleteWatch = mutation({
  args: { watchId: v.id("watches") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const snapshots = await ctx.db
      .query("snapshots")
      .withIndex("by_watch", (q) => q.eq("watchId", args.watchId))
      .collect();
    for (const s of snapshots) {
      await ctx.db.delete(s._id);
    }
    const alerts = await ctx.db
      .query("alerts")
      .withIndex("by_watch", (q) => q.eq("watchId", args.watchId))
      .collect();
    for (const a of alerts) {
      await ctx.db.delete(a._id);
    }
    await ctx.db.delete(args.watchId);
    return null;
  },
});

export const toggleWatch = mutation({
  args: {
    watchId: v.id("watches"),
    status: v.union(v.literal("active"), v.literal("paused")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.watchId, { status: args.status });
    return null;
  },
});

/* ---------------- Internal (used by check.ts) ---------------- */

export const getWatchInternal = internalQuery({
  args: { watchId: v.id("watches") },
  returns: v.union(watchDoc, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.watchId);
  },
});

export const getLatestSnapshot = internalQuery({
  args: { watchId: v.id("watches") },
  returns: v.union(snapshotDoc, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("snapshots")
      .withIndex("by_watch", (q) => q.eq("watchId", args.watchId))
      .order("desc")
      .first();
  },
});

export const getDueWatchIds = internalQuery({
  args: { now: v.number() },
  returns: v.array(v.id("watches")),
  handler: async (ctx, { now }) => {
    const active = ctx.db
      .query("watches")
      .withIndex("by_status", (q) => q.eq("status", "active"));
    const due = [];
    for await (const watch of active) {
      if (!watch.lastCheckedAt || now - watch.lastCheckedAt >= watch.cadenceMs) {
        due.push(watch._id);
      }
    }
    return due;
  },
});

export const setCheckState = internalMutation({
  args: {
    watchId: v.id("watches"),
    status: v.union(
      v.literal("checking"),
      v.literal("ok"),
      v.literal("triggered"),
      v.literal("error"),
    ),
    error: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Setting lastError to undefined deletes the field, clearing stale errors.
    await ctx.db.patch(args.watchId, {
      lastStatus: args.status,
      lastCheckedAt: Date.now(),
      lastError: args.error,
    });
    return null;
  },
});

export const recordSnapshot = internalMutation({
  args: {
    watchId: v.id("watches"),
    markdownHash: v.string(),
    excerpt: v.string(),
    note: v.string(),
    status: v.union(v.literal("ok"), v.literal("triggered")),
  },
  returns: v.null(),
  handler: async (ctx, { status, ...snapshot }) => {
    const now = Date.now();
    await ctx.db.insert("snapshots", { ...snapshot, createdAt: now });
    await ctx.db.patch(snapshot.watchId, {
      lastStatus: status,
      lastCheckedAt: now,
      lastError: undefined,
    });
    return null;
  },
});

export const addAlert = internalMutation({
  args: {
    watchId: v.id("watches"),
    subject: v.string(),
    explanation: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
  },
  returns: v.id("alerts"),
  handler: async (ctx, args) => {
    return await ctx.db.insert("alerts", {
      watchId: args.watchId,
      subject: args.subject,
      explanation: args.explanation,
      sentAt: Date.now(),
      status: args.status,
    });
  },
});

export const getConfig = internalQuery({
  args: { key: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const doc = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    return doc ? doc.value : null;
  },
});

export const setConfig = internalMutation({
  args: { key: v.string(), value: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { value: args.value });
    } else {
      await ctx.db.insert("config", { key: args.key, value: args.value });
    }
    return null;
  },
});
