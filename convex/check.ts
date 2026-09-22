"use node";

// Ambient declaration: Convex Node actions have process.env at runtime, but
// this sandbox's tsconfig has no @types/node installed (package.json is off-limits).
declare const process: { env: Record<string, string | undefined> };

import { action, internalAction, type ActionCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal, api } from "./_generated/api.js";
import type { RegisteredAction } from "convex/server";
import type { Id } from "./_generated/dataModel.js";

/* ---------------- Module-local helpers ---------------- */

function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, "0") +
    (h1 >>> 0).toString(16).padStart(8, "0")
  );
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "that page";
  }
}

async function ensureInboxId(ctx: ActionCtx): Promise<string> {
  const existing = await ctx.runQuery(internal.watches.getConfig, {
    key: "agentmail_inbox_id",
  });
  if (existing) return existing;
  const apiKey = process.env.AGENTMAIL_API_KEY;
  if (!apiKey) {
    throw new Error("AGENTMAIL_API_KEY is not configured in the Convex dashboard.");
  }
  // Idempotent bootstrap: reuse the existing "FinePrint" inbox if one is
  // already in the org (e.g. created by an earlier attempt whose id was lost).
  try {
    const listRes = await fetch("https://api.agentmail.to/v0/inboxes", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (listRes.ok) {
      const list = (await listRes.json()) as {
        inboxes?: Array<{ inbox_id?: unknown; display_name?: unknown }>;
      };
      const match = (list.inboxes ?? []).find(
        (i) => i.display_name === "FinePrint" && typeof i.inbox_id === "string",
      );
      if (match) {
        const id = match.inbox_id as string;
        await ctx.runMutation(internal.watches.setConfig, {
          key: "agentmail_inbox_id",
          value: id,
        });
        return id;
      }
    }
  } catch {
    // Fall through to inbox creation.
  }
  const res = await fetch("https://api.agentmail.to/v0/inboxes", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ display_name: "FinePrint" }),
  });
  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(
      `AgentMail inbox creation failed (${res.status}): ${bodyText.slice(0, 300)}`,
    );
  }
  const j = (await res.json()) as {
    inbox_id?: unknown;
    id?: unknown;
    inbox?: { id?: unknown };
    data?: { id?: unknown };
  };
  const rawId = j.inbox_id ?? j.id ?? j.inbox?.id ?? j.data?.id;
  if (typeof rawId !== "string" || rawId.length === 0) {
    throw new Error("AgentMail inbox creation returned no id.");
  }
  await ctx.runMutation(internal.watches.setConfig, {
    key: "agentmail_inbox_id",
    value: rawId,
  });
  return rawId;
}

async function sendEmail(
  ctx: ActionCtx,
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const inboxId = await ensureInboxId(ctx);
  const apiKey = process.env.AGENTMAIL_API_KEY;
  if (!apiKey) {
    throw new Error("AGENTMAIL_API_KEY is not configured in the Convex dashboard.");
  }
  const res = await fetch(
    `https://api.agentmail.to/v0/inboxes/${inboxId}/messages/send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to: [to], subject, text }),
    },
  );
  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(
      `AgentMail send failed (${res.status}): ${bodyText.slice(0, 300)}`,
    );
  }
}

async function scrape(url: string): Promise<string> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new Error("FIRECRAWL_API_KEY is not configured in the Convex dashboard.");
  }
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url, formats: ["markdown"] }),
  });
  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(
      `Firecrawl scrape failed (${res.status}): ${bodyText.slice(0, 300)}`,
    );
  }
  const json = (await res.json()) as {
    success?: boolean;
    error?: unknown;
    data?: { markdown?: string };
  };
  if (json.success === false) {
    throw new Error(String(json.error ?? "Firecrawl scrape failed."));
  }
  const markdown = json.data?.markdown;
  if (!markdown) {
    throw new Error("Firecrawl returned no markdown for this URL.");
  }
  return markdown;
}

async function analyzeConcern(args: {
  oldExcerpt: string | null;
  newExcerpt: string;
  concern: string;
}): Promise<{ triggered: boolean; explanation: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured in the Convex dashboard.");
  }
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 600,
      messages: [
        {
          role: "system",
          content:
            'You are a consumer-protection analyst. Given the user\'s concern and page text (old and new versions of a terms/pricing/cancellation policy page), decide whether the user\'s concern is TRIGGERED. If there is no old version, judge the current text against the concern directly. Reply with JSON only: {"triggered": boolean, "explanation": string}. The explanation must be plain English, specific (cite the changed wording or the relevant clause), and say why it matters to the user\'s wallet. If not triggered, briefly say what you checked.',
        },
        {
          role: "user",
          content: `CONCERN: ${args.concern}\n\nOLD VERSION:\n${args.oldExcerpt ?? "(first snapshot — no previous version)"}\n\nNEW VERSION:\n${args.newExcerpt}`,
        },
      ],
    }),
  });
  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(
      `OpenAI analysis failed (${res.status}): ${bodyText.slice(0, 300)}`,
    );
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned no analysis content.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("OpenAI returned unparseable JSON.");
  }
  const obj = parsed as { triggered?: unknown; explanation?: unknown };
  return {
    triggered: Boolean(obj.triggered),
    explanation:
      typeof obj.explanation === "string" && obj.explanation.length > 0
        ? obj.explanation
        : "No explanation returned.",
  };
}

/* ---------------- Actions ---------------- */

// NOTE: exports carry explicit RegisteredAction annotations. Under this
// repo's TS version, inferring an action's type while its handler captures
// `ctx.runQuery(internal.…)` results trips TS7022 circularity through the
// generated api types; the annotations break the cycle (Args/Returns params
// are phantom on RegisteredAction).
export const checkWatch: RegisteredAction<
  "public",
  { watchId: Id<"watches"> },
  { ok: boolean; triggered: boolean; message: string }
> = action({
  args: { watchId: v.id("watches") },
  returns: v.object({
    ok: v.boolean(),
    triggered: v.boolean(),
    message: v.string(),
  }),
  handler: async (ctx, args) => {
    const watch = await ctx.runQuery(internal.watches.getWatchInternal, {
      watchId: args.watchId,
    });
    if (!watch) throw new Error("Watch not found.");
    if (watch.status === "paused") {
      return { ok: false, triggered: false, message: "Watch is paused." };
    }

    await ctx.runMutation(internal.watches.setCheckState, {
      watchId: args.watchId,
      status: "checking",
    });

    let markdown: string;
    try {
      markdown = await scrape(watch.url);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await ctx.runMutation(internal.watches.setCheckState, {
        watchId: args.watchId,
        status: "error",
        error: msg,
      });
      return { ok: false, triggered: false, message: `Scrape failed: ${msg}` };
    }

    const hash = cyrb53(markdown);
    const excerpt = markdown.slice(0, 1500);
    const latest = await ctx.runQuery(internal.watches.getLatestSnapshot, {
      watchId: args.watchId,
    });

    if (latest && latest.markdownHash === hash) {
      await ctx.runMutation(internal.watches.setCheckState, {
        watchId: args.watchId,
        status: "ok",
      });
      return { ok: true, triggered: false, message: "No changes since last check." };
    }

    let analysis: { triggered: boolean; explanation: string };
    try {
      analysis = await analyzeConcern({
        oldExcerpt: latest?.excerpt ?? null,
        newExcerpt: excerpt,
        concern: watch.concern,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await ctx.runMutation(internal.watches.setCheckState, {
        watchId: args.watchId,
        status: "error",
        error: msg,
      });
      return { ok: false, triggered: false, message: `Analysis failed: ${msg}` };
    }

    await ctx.runMutation(internal.watches.addSnapshot, {
      watchId: args.watchId,
      markdownHash: hash,
      excerpt,
      note: latest
        ? analysis.triggered
          ? "Change detected — alert sent."
          : "Change detected — concern not triggered."
        : "Baseline snapshot.",
    });

    await ctx.runMutation(internal.watches.setCheckState, {
      watchId: args.watchId,
      status: analysis.triggered ? "triggered" : "ok",
    });

    if (analysis.triggered) {
      const subject = `🔍 FinePrint alert: ${hostnameOf(watch.url)}`;
      const body = `Your FinePrint watch was triggered.\n\nURL: ${watch.url}\nYour concern: ${watch.concern}\n\nWhat changed and why it matters:\n${analysis.explanation}\n\n— FinePrint, the fine print watchdog`;
      try {
        await sendEmail(ctx, watch.email, subject, body);
        await ctx.runMutation(internal.watches.addAlert, {
          watchId: args.watchId,
          subject,
          explanation: analysis.explanation,
          status: "sent",
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await ctx.runMutation(internal.watches.addAlert, {
          watchId: args.watchId,
          subject,
          explanation: analysis.explanation + `\n\n(Email delivery failed: ${msg})`,
          status: "failed",
        });
        return {
          ok: true,
          triggered: true,
          message: "Change detected but the alert email failed to send.",
        };
      }
    }

    return {
      ok: true,
      triggered: analysis.triggered,
      message: analysis.triggered
        ? "Change detected — alert email sent."
        : latest
          ? "Page changed, but your concern was not triggered."
          : "Baseline snapshot saved.",
    };
  },
});

export const sendConfirmEmail: RegisteredAction<
  "internal",
  { watchId: Id<"watches"> },
  null
> = internalAction({
  args: { watchId: v.id("watches") },
  returns: v.null(),
  handler: async (ctx, args) => {
    try {
      const watch = await ctx.runQuery(internal.watches.getWatchInternal, {
        watchId: args.watchId,
      });
      if (!watch) return null;
      await sendEmail(
        ctx,
        watch.email,
        `✅ FinePrint is now watching ${hostnameOf(watch.url)}`,
        `You're watching:\n${watch.url}\n\nYour concern: "${watch.concern}"\n\nWe'll re-check this page every ${watch.cadenceMs / 3600000} hours. If anything changes in a way that triggers your concern, you'll get an email explaining what changed and why it matters.\n\n— FinePrint, the fine print watchdog`,
      );
    } catch (e) {
      console.error("confirm email failed:", e);
    }
    return null;
  },
});

export const checkDueWatches: RegisteredAction<
  "internal",
  {},
  { dispatched: number }
> = internalAction({
  args: {},
  returns: v.object({ dispatched: v.number() }),
  handler: async (ctx) => {
    const watches = await ctx.runQuery(internal.watches.getActiveWatches, {});
    const now = Date.now();
    let n = 0;
    for (const w of watches) {
      if (!w.lastCheckedAt || now - w.lastCheckedAt >= w.cadenceMs) {
        await ctx.scheduler.runAfter(0, api.check.checkWatch, { watchId: w._id });
        n++;
      }
    }
    return { dispatched: n };
  },
});

export const ensureInbox: RegisteredAction<"public", {}, { inboxId: string }> =
  action({
  args: {},
  returns: v.object({ inboxId: v.string() }),
  handler: async (ctx) => {
    const inboxId = await ensureInboxId(ctx);
    return { inboxId };
  },
});
