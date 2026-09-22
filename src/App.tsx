import { useEffect, useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../convex/_generated/api.js";
import type { WatchId } from "./components/ui.js";
import {
  timeAgo,
  formatDateTime,
  Skeleton,
  type Watch,
  type Alert,
} from "./components/ui.js";
import NewWatchForm from "./components/NewWatchForm.js";
import WatchCard from "./components/WatchCard.js";
import WatchDetail from "./components/WatchDetail.js";

interface CheckResult {
  ok: boolean;
  triggered: boolean;
  message: string;
}

export default function App() {
  const watches = useQuery(api.watches.listWatches) as Watch[] | undefined;
  const setup = useQuery(api.watches.getSetupStatus) as
    | { inboxConfigured: boolean }
    | undefined;
  const recentAlerts = useQuery(api.watches.getAlerts, {}) as
    | Alert[]
    | undefined;

  const deleteWatch = useMutation(api.watches.deleteWatch);
  const toggleWatch = useMutation(api.watches.toggleWatch);
  const checkWatch = useAction(api.check.checkWatch);

  const [selectedId, setSelectedId] = useState<WatchId | null>(null);
  const [checkingIds, setCheckingIds] = useState<string[]>([]);
  const [checkMessages, setCheckMessages] = useState<Record<string, string>>({});

  // Auto-select the first watch once the list loads.
  useEffect(() => {
    if (selectedId === null && watches && watches.length > 0) {
      setSelectedId(watches[0]._id);
    }
  }, [watches, selectedId]);

  // Clear selection if the selected watch was deleted.
  useEffect(() => {
    if (
      selectedId !== null &&
      watches !== undefined &&
      !watches.some((w) => w._id === selectedId)
    ) {
      setSelectedId(watches.length > 0 ? watches[0]._id : null);
    }
  }, [watches, selectedId]);

  const subscribed = watches !== undefined;

  async function handleDelete(watch: Watch) {
    if (
      window.confirm(
        `Delete the watch for ${watch.url}? This cannot be undone.`,
      )
    ) {
      await deleteWatch({ watchId: watch._id });
    }
  }

  async function handleToggle(watch: Watch) {
    await toggleWatch({
      watchId: watch._id,
      status: watch.status === "active" ? "paused" : "active",
    });
  }

  async function handleCheckNow(watch: Watch) {
    const key = String(watch._id);
    if (checkingIds.includes(key)) return;
    setCheckingIds((ids) => [...ids, key]);
    try {
      const res = (await checkWatch({ watchId: watch._id })) as CheckResult;
      setCheckMessages((m) => ({ ...m, [key]: res.message }));
      window.setTimeout(() => {
        setCheckMessages((m) => {
          const next = { ...m };
          delete next[key];
          return next;
        });
      }, 8000);
    } catch (err) {
      setCheckMessages((m) => ({
        ...m,
        [key]: err instanceof Error ? err.message : "Check failed.",
      }));
    } finally {
      setCheckingIds((ids) => ids.filter((id) => id !== key));
    }
  }

  const selectedWatch = watches?.find((w) => w._id === selectedId) ?? null;

  return (
    <div className="fp-grain min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 border-b border-stone-800 pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-stone-100">
              Fine<span className="text-amber-400">Print</span>
            </h1>
            <p className="mt-1 text-sm text-stone-400">
              the fine print finally has a watchdog
            </p>
          </div>
          <div
            className="flex shrink-0 items-center gap-2 rounded-full border border-stone-700/60 bg-stone-900/60 px-3 py-1.5 text-xs font-semibold text-stone-300"
            aria-label={subscribed ? "Live" : "Connecting"}
          >
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full ${
                  subscribed ? "animate-ping bg-emerald-400 opacity-60" : "bg-stone-600"
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  subscribed ? "bg-emerald-400" : "bg-stone-600"
                }`}
              />
            </span>
            {subscribed ? "live" : "connecting"}
          </div>
        </header>

        {/* Setup banner */}
        {setup !== undefined && !setup.inboxConfigured && (
          <div
            role="note"
            className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
          >
            Email alerts activate automatically on first send — make sure{" "}
            <code className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-xs text-amber-300">
              AGENTMAIL_API_KEY
            </code>{" "}
            is set in the Convex dashboard.
          </div>
        )}

        <main className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Left column: form + watch list */}
          <div className="space-y-6 lg:col-span-2">
            <NewWatchForm onCreated={(id) => setSelectedId(id)} />

            <section aria-label="Watches">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-amber-400/90">
                Watches
              </h2>
              {watches === undefined ? (
                <div className="space-y-3">
                  <Skeleton className="h-36 w-full" />
                  <Skeleton className="h-36 w-full" />
                </div>
              ) : watches.length === 0 ? (
                <div className="fp-card p-6 text-center text-sm text-stone-500">
                  No watches yet — add your first above.
                </div>
              ) : (
                <div className="space-y-3">
                  {watches.map((watch) => (
                    <WatchCard
                      key={String(watch._id)}
                      watch={watch}
                      selected={watch._id === selectedId}
                      checking={checkingIds.includes(String(watch._id))}
                      checkMessage={checkMessages[String(watch._id)] ?? null}
                      onSelect={() => setSelectedId(watch._id)}
                      onToggle={() => void handleToggle(watch)}
                      onDelete={() => void handleDelete(watch)}
                      onCheckNow={() => void handleCheckNow(watch)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right column: detail + alerts feed */}
          <div className="space-y-6">
            <section aria-label="Watch details">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-amber-400/90">
                Details
              </h2>
              {selectedWatch ? (
                <WatchDetail key={String(selectedWatch._id)} watchId={selectedWatch._id} />
              ) : (
                <div className="fp-card p-6 text-center text-sm text-stone-500">
                  {watches === undefined
                    ? "Loading…"
                    : "Select a watch to see its detail."}
                </div>
              )}
            </section>

            <section aria-label="Recent alerts">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-amber-400/90">
                Recent alerts
              </h2>
              {recentAlerts === undefined ? (
                <div className="space-y-2">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : recentAlerts.length === 0 ? (
                <div className="fp-card p-6 text-center text-sm text-stone-500">
                  No alerts yet. When a watched page changes against your
                  concern, it will show up here.
                </div>
              ) : (
                <ul className="space-y-2">
                  {recentAlerts.slice(0, 8).map((a) => (
                    <li key={String(a._id)} className="fp-card px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-stone-200">
                          {a.subject}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            a.status === "sent"
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                              : "border-red-500/50 bg-red-500/15 text-red-300"
                          }`}
                        >
                          {a.status === "sent" ? "Sent" : "Failed"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-400">
                        {a.explanation}
                      </p>
                      <p
                        className="mt-1 text-xs text-stone-600"
                        title={formatDateTime(a.sentAt)}
                      >
                        {timeAgo(a.sentAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </main>

        <footer className="mt-10 border-t border-stone-800 pt-5 text-center text-xs text-stone-600">
          <p>Built with Convex · OpenAI · Firecrawl · AgentMail</p>
          <p className="mt-1">
            FinePrint — Convex hackathon entry. Read the fine print before it
            reads you.
          </p>
        </footer>
      </div>
    </div>
  );
}
