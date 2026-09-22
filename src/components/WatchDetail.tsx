import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api.js";
import {
  StatusBadge,
  formatDateTime,
  cadenceLabel,
  hostnameOf,
  Skeleton,
  type WatchId,
  type Watch,
  type Snapshot,
  type Alert,
} from "./ui.js";

export default function WatchDetail({ watchId }: { watchId: WatchId }) {
  const watch = useQuery(api.watches.getWatch, { watchId }) as
    | Watch
    | null
    | undefined;
  const snapshots = useQuery(api.watches.getSnapshots, { watchId }) as
    | Snapshot[]
    | undefined;
  const alerts = useQuery(api.watches.getAlerts, { watchId }) as
    | Alert[]
    | undefined;

  if (watch === undefined) {
    return (
      <div className="fp-card space-y-3 p-5">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (watch === null) {
    return (
      <div className="fp-card p-5 text-sm text-stone-400">
        This watch no longer exists. Select another from the list.
      </div>
    );
  }

  return (
    <section className="fp-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="truncate text-lg font-bold text-stone-100">
          {hostnameOf(watch.url)}
        </h2>
        <StatusBadge watch={watch} />
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Concern
          </dt>
          <dd className="mt-1 text-stone-200">{watch.concern}</dd>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              Alert email
            </dt>
            <dd className="mt-1 break-all font-mono text-xs text-stone-300">
              {watch.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              Cadence
            </dt>
            <dd className="mt-1 text-stone-300">{cadenceLabel(watch.cadenceMs)}</dd>
          </div>
        </div>
      </dl>

      <div className="mt-5">
        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400/90">
          Snapshot history
        </h3>
        {snapshots === undefined ? (
          <div className="mt-2 space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : snapshots.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">
            No snapshots yet — the first check will record one.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {snapshots.map((s) => (
              <li
                key={String(s._id)}
                className="rounded-lg border border-stone-700/60 bg-stone-900/60 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-stone-300">
                    {formatDateTime(s.createdAt)}
                  </span>
                  {s.note && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                      {s.note}
                    </span>
                  )}
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-stone-500 hover:text-amber-300">
                    View excerpt
                  </summary>
                  <p className="mt-1 whitespace-pre-wrap font-mono text-xs leading-relaxed text-stone-400">
                    {s.excerpt}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-5">
        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400/90">
          Alerts
        </h3>
        {alerts === undefined ? (
          <div className="mt-2 space-y-2">
            <Skeleton className="h-12 w-full" />
          </div>
        ) : alerts.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">
            No alerts sent for this watch yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {alerts.map((a) => (
              <li
                key={String(a._id)}
                className="rounded-lg border border-stone-700/60 bg-stone-900/60 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-200">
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
                <p className="mt-0.5 text-xs text-stone-500">
                  {formatDateTime(a.sentAt)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-400">
                  {a.explanation}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
