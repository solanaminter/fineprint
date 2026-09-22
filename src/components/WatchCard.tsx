import { StatusBadge, timeAgo, hostnameOf, type Watch } from "./ui.js";

interface WatchCardProps {
  watch: Watch;
  selected: boolean;
  checking: boolean;
  checkMessage: string | null;
  onSelect: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onCheckNow: () => void;
}

export default function WatchCard({
  watch,
  selected,
  checking,
  checkMessage,
  onSelect,
  onToggle,
  onDelete,
  onCheckNow,
}: WatchCardProps) {
  return (
    <article
      onClick={onSelect}
      className={`fp-card cursor-pointer p-4 transition-colors ${
        selected ? "border-amber-500/60" : "hover:border-stone-500/60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-stone-100">
            {hostnameOf(watch.url)}
          </h3>
          <a
            href={watch.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="block truncate font-mono text-xs text-stone-500 hover:text-amber-300"
          >
            {watch.url}
          </a>
        </div>
        <StatusBadge watch={watch} />
      </div>

      <p className="mt-2 line-clamp-2 text-sm text-stone-300">{watch.concern}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
        <span>
          {watch.lastCheckedAt
            ? `Last checked ${timeAgo(watch.lastCheckedAt)}`
            : "Not checked yet"}
        </span>
        <span>{watch.status === "paused" ? "Paused" : "Active"}</span>
      </div>

      {watch.lastStatus === "error" && watch.lastError && (
        <p className="mt-2 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-xs text-red-300">
          {watch.lastError}
        </p>
      )}

      {checkMessage && (
        <p className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200">
          {checkMessage}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onCheckNow}
          disabled={checking}
          className="fp-btn-ghost"
        >
          {checking ? "Checking…" : "Check now"}
        </button>
        <button type="button" onClick={onToggle} className="fp-btn-ghost">
          {watch.status === "active" ? "Pause" : "Resume"}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="fp-btn-ghost hover:border-red-500/60 hover:text-red-300"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
