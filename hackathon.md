# FinePrint — build log

**Convex All Gas Hackathon** · sponsored by OpenAI, Firecrawl & AgentMail
**Tagline:** *the fine print finally has a watchdog.*

## What it is

FinePrint is an everyday consumer app for anyone who has ever been burned by page 47 of a terms-of-service update. You paste the URL of a terms page, pricing page, or cancellation/refund policy, and describe your worry in plain English — *"alert me if the cancellation fee increases"*, *"tell me if they add new fees or raise prices"*. FinePrint then:

1. **Watches** — scrapes the page on a schedule (every 6/12/24h via a Convex cron) plus a manual "Check now" button.
2. **Understands** — diffs each new snapshot against the previous one and asks OpenAI whether *your specific concern* was triggered, producing a plain-English explanation of what changed and why it matters to your wallet.
3. **Alerts** — emails you the explanation the moment your concern triggers. A "watch confirmed" email goes out the instant you create a watch.
4. **Shows everything live** — the dashboard is 100% realtime Convex subscriptions: watch list, per-watch snapshot/change history, and the alert log all update without refresh.

## Stack

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4, served from Convex static hosting at `https://kindhearted-mink-535.convex.site` via the official `@convex-dev/static-hosting` component (component-owned root mode: SPA owns `/`, backend HTTP under `/api`).
- **Backend:** Convex functions only — queries, mutations, Node-runtime actions, scheduled functions, cron jobs. No other backend.
- **Realtime:** `convex/react` `useQuery` subscriptions across watches, snapshots, and alerts.

## Architecture

```
[Vite SPA @ *.convex.site]
        │  Convex client (useQuery / useMutation / useAction)
        ▼
[Convex deployment]
 ├── watches.ts      queries: listWatches, getWatch, getSnapshots, getAlerts, getSetupStatus
 │                   mutations: createWatch (validates + schedules confirm email),
 │                              deleteWatch, toggleWatch
 │                   internal: setCheckState, addSnapshot, addAlert, getConfig/setConfig…
 ├── check.ts        actions (Node runtime):
 │                     checkWatch      — Firecrawl scrape → hash compare → OpenAI
 │                                       concern analysis → AgentMail alert → snapshot+alert rows
 │                     sendConfirmEmail— "watch confirmed" email on watch creation
 │                     checkDueWatches — fan-out to watches whose cadence elapsed
 │                     ensureInbox     — idempotent AgentMail inbox bootstrap
 ├── crons.ts        hourly interval → checkDueWatches (per-watch cadence: 6h/12h/24h)
 └── schema.ts       watches, snapshots, alerts, config tables
```

The check loop is the heart of the app: scrape → deterministic hash compare (no wasted OpenAI calls when nothing changed) → LLM judges the *diff* against the user's concern → email only when triggered → every step persisted and visible in the UI. Failures (scrape errors, missing keys) are surfaced honestly in the dashboard, never silently swallowed.

## The four sponsors — what each one really does

| Sponsor | Real work it does in FinePrint |
|---|---|
| **Convex** | The entire backend: database (watches/snapshots/alerts/config), queries, mutations, Node actions, scheduler, cron jobs, realtime sync to the dashboard, and static hosting of the SPA on `convex.site`. |
| **OpenAI** | `gpt-4o-mini` acts as a consumer-protection analyst on every changed snapshot: given the old text, new text, and the user's plain-English concern, it returns `{triggered, explanation}` — the judgment call and the plain-English "why it matters" that goes into the alert email. |
| **Firecrawl** | Scrapes the watched URL to clean markdown (`/v2/scrape`, `formats: ["markdown"]`) on every scheduled and manual check. Without it there is nothing to diff. |
| **AgentMail** | Sends real emails: the "watch confirmed" email on watch creation and the triggered-concern alert email with OpenAI's explanation. The inbox is bootstrapped via the AgentMail API and its id stored in Convex. |

No mocks, no simulated alerts. If an API call fails, the watch shows an honest error state.

## Environment variables (set in the Convex dashboard)

- `FIRECRAWL_API_KEY`
- `OPENAI_API_KEY`
- `AGENTMAIL_API_KEY`

The AgentMail inbox is created automatically on first use (`ensureInbox`); no manual inbox id needed.

## Deploy

```bash
npm install
npx convex login            # one-time: link/create the Convex project
npm run deploy              # builds the SPA with VITE_CONVEX_URL injected,
                            # deploys backend functions, uploads static files
```

The app is then live at `https://kindhearted-mink-535.convex.site`.

## Live URL

<!-- filled at deploy time -->
`https://kindhearted-mink-535.convex.site`

## Demo video

<!-- filled after upload -->
`<YouTube link>`

## Build log

- 01:15 PT — scaffold: Vite + React + Tailwind + Convex, `@convex-dev/static-hosting` wired in component-owned root mode.
- 01:40 PT — backend: schema, watch CRUD, Node actions (Firecrawl scrape → hash diff → OpenAI concern analysis → AgentMail alerts), hourly cron fan-out.
- 02:30 PT — frontend: realtime dashboard, new-watch form, per-watch history, alert feed, setup banner.
- 03:30 PT — `npm run build` + `tsc --noEmit` clean; docs written; handed off for deploy + submit before the 12:00 PM PT deadline.
