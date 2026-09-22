import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api.js";
import type { WatchId } from "./ui.js";

const CADENCES = [
  { label: "Every 6 hours", ms: 21600000 },
  { label: "Every 12 hours", ms: 43200000 },
  { label: "Every 24 hours", ms: 86400000 },
];

export default function NewWatchForm({
  onCreated,
}: {
  onCreated: (id: WatchId) => void;
}) {
  const createWatch = useMutation(api.watches.createWatch);
  const [url, setUrl] = useState("");
  const [concern, setConcern] = useState("");
  const [email, setEmail] = useState("");
  const [cadenceMs, setCadenceMs] = useState(21600000);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const id = (await createWatch({
        url: url.trim(),
        concern: concern.trim(),
        email: email.trim(),
        cadenceMs,
      })) as WatchId;
      setUrl("");
      setConcern("");
      setEmail("");
      setCadenceMs(21600000);
      onCreated(id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="fp-card p-5 sm:p-6">
      <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-amber-400/90">
        New watch
      </h2>
      <p className="mt-1 text-sm text-stone-400">
        Point FinePrint at a page of fine print. We&apos;ll check it on a
        schedule and email you the moment your concern is affected.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label htmlFor="fp-url" className="mb-1 block text-xs font-medium text-stone-400">
            Page URL
          </label>
          <input
            id="fp-url"
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/terms"
            className="fp-input font-mono"
          />
        </div>
        <div>
          <label htmlFor="fp-concern" className="mb-1 block text-xs font-medium text-stone-400">
            What should we watch for?
          </label>
          <textarea
            id="fp-concern"
            required
            rows={2}
            value={concern}
            onChange={(e) => setConcern(e.target.value)}
            placeholder="e.g. Alert me if the cancellation fee increases or they add new fees"
            className="fp-input resize-y"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="fp-email" className="mb-1 block text-xs font-medium text-stone-400">
              Alert email
            </label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="fp-input"
            />
          </div>
          <div>
            <label htmlFor="fp-cadence" className="mb-1 block text-xs font-medium text-stone-400">
              Check cadence
            </label>
            <select
              id="fp-cadence"
              value={cadenceMs}
              onChange={(e) => setCadenceMs(Number(e.target.value))}
              className="fp-input"
            >
              {CADENCES.map((c) => (
                <option key={c.ms} value={c.ms} className="bg-stone-900">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && (
          <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <button type="submit" disabled={submitting} className="fp-btn-primary">
          {submitting ? "Starting watch…" : "Start watching"}
        </button>
      </form>
    </section>
  );
}
