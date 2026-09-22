import type { Id } from "../../convex/_generated/dataModel.js";

export type WatchId = Id<"watches">;

export type WatchStatus = "active" | "paused";
export type LastStatus = "ok" | "triggered" | "error" | "checking";

export interface Watch {
  _id: WatchId;
  _creationTime: number;
  url: string;
  concern: string;
  email: string;
  cadenceMs: number;
  status: WatchStatus;
  lastCheckedAt?: number;
  lastStatus?: LastStatus;
  lastError?: string;
  createdAt: number;
}

export interface Snapshot {
  _id: Id<"snapshots">;
  _creationTime: number;
  watchId: WatchId;
  markdownHash: string;
  excerpt: string;
  createdAt: number;
  note?: string;
}

export interface Alert {
  _id: Id<"alerts">;
  _creationTime: number;
  watchId: WatchId;
  subject: string;
  explanation: string;
  sentAt: number;
  status: "sent" | "failed";
}

export function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function cadenceLabel(ms: number): string {
  const h = Math.round(ms / 3600000);
  return `Every ${h} hour${h === 1 ? "" : "s"}`;
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function StatusBadge({ watch }: { watch: Watch }) {
  let label = "Not checked yet";
  let cls =
    "border-stone-600/60 bg-stone-700/40 text-stone-300";

  if (watch.status === "paused") {
    label = "Paused";
    cls = "border-stone-600/60 bg-stone-700/40 text-stone-400";
  } else if (watch.lastStatus === "checking") {
    label = "Checking…";
    cls = "animate-pulse border-amber-500/50 bg-amber-500/15 text-amber-300";
  } else if (watch.lastStatus === "triggered") {
    label = "Change detected";
    cls = "border-red-500/50 bg-red-500/15 text-red-300";
  } else if (watch.lastStatus === "error") {
    label = "Check failed";
    cls = "border-red-500/50 bg-red-500/15 text-red-300";
  } else if (watch.lastStatus === "ok") {
    label = "No changes";
    cls = "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {label}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded bg-stone-800/70 ${className}`} />
  );
}
