# FinePrint 🔍

**The fine print finally has a watchdog.**

FinePrint watches the terms of service, pricing pages, and cancellation/refund policies that affect your wallet. Paste a URL, describe your concern in plain English (*"alert me if the cancellation fee increases"*), and get an email the moment something changes — with a plain-English explanation of what changed and why it matters.

Built for the **Convex All Gas Hackathon** (sponsored by OpenAI, Firecrawl & AgentMail). See [hackathon.md](./hackathon.md) for the build log.

## Live demo

<!-- filled at deploy time -->
`https://kindhearted-mink-535.convex.site`

## Demo video

<!-- filled after upload -->
`<YouTube link>` (under 3 minutes — full click-through of the real product)

## How it works

1. **Create a watch** — URL + concern + your email + check cadence (6h/12h/24h). You instantly get a "watch confirmed" email (AgentMail).
2. **Automatic checks** — a Convex cron fans out every hour to watches whose cadence elapsed; Firecrawl scrapes the page to markdown; a hash compare skips unchanged pages.
3. **AI judgment** — when the page *does* change, OpenAI (`gpt-4o-mini`) reads the old vs. new text against your concern and decides if it's triggered, writing the explanation.
4. **Email alert** — if triggered, AgentMail sends you the explanation. Every snapshot, decision, and email is stored and shown live in the dashboard.
5. **Realtime dashboard** — watches, snapshot history, and the alert log are Convex live subscriptions; everything updates without refresh. "Check now" runs the loop on demand.

## Local development

Prerequisites: Node 20+, a Convex account, and API keys for Firecrawl, OpenAI, and AgentMail.

```bash
npm install
npx convex dev          # creates/selects the dev deployment, runs backend
npm run dev             # Vite dev server (uses .env.local VITE_CONVEX_URL)
```

Set `VITE_CONVEX_URL` in `.env.local` to your dev deployment URL (printed by `npx convex dev`).

Backend env vars (Convex dashboard → Settings → Environment Variables, or `npx convex env set`):

```bash
npx convex env set FIRECRAWL_API_KEY <key>
npx convex env set OPENAI_API_KEY <key>
npx convex env set AGENTMAIL_API_KEY <key>
```

The AgentMail inbox is bootstrapped automatically on first email send.

## Production deploy

```bash
npm run deploy
# → vite build (VITE_CONVEX_URL injected) → convex deploy → static files uploaded
# App is live at https://kindhearted-mink-535.convex.site
```

## Project layout

```
convex/
  schema.ts          # watches, snapshots, alerts, config
  watches.ts         # queries + mutations (CRUD, history, setup status)
  check.ts           # Node actions: checkWatch, sendConfirmEmail, checkDueWatches, ensureInbox
  crons.ts           # hourly fan-out to due watches
  convex.config.ts   # @convex-dev/static-hosting component (serves the SPA)
src/
  App.tsx            # dashboard shell
  components/        # NewWatchForm, WatchCard, WatchDetail, alerts feed, ui helpers
  main.tsx           # ConvexProvider wiring
  index.css          # Tailwind v4 + FinePrint theme
```

## Honesty notes

- Every sponsor integration is real — no mocks, no simulated alerts.
- If Firecrawl can't scrape a page or a key is missing, the watch shows an error state with the reason instead of pretending.
- Unchanged pages cost no OpenAI calls (hash compare short-circuits).
