import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One watched page: a URL + a plain-English concern + where to send alerts.
  watches: defineTable({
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
  }).index("by_status", ["status"]),

  // Immutable scrape snapshots per watch; change detection compares hashes.
  snapshots: defineTable({
    watchId: v.id("watches"),
    markdownHash: v.string(),
    excerpt: v.string(),
    createdAt: v.number(),
    note: v.optional(v.string()),
  }).index("by_watch", ["watchId"]),

  // Alert emails actually sent (or failed) via AgentMail.
  alerts: defineTable({
    watchId: v.id("watches"),
    subject: v.string(),
    explanation: v.string(),
    sentAt: v.number(),
    status: v.union(v.literal("sent"), v.literal("failed")),
  }).index("by_watch", ["watchId"]),

  // Key/value config, e.g. the AgentMail inbox id created on first use.
  config: defineTable({
    key: v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),
});
