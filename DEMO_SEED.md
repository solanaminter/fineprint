# DEMO_SEED — how to demo FinePrint live (for the video + judges)

Goal: in under 3 minutes, show a real watch being created, a real check running, a real AI judgment, and a real alert email.

## One-time setup (before recording)

1. Deploy: `npm run deploy` → note the `https://kindhearted-mink-535.convex.site` URL.
2. In the Convex dashboard → Settings → Environment Variables, set:
   - `FIRECRAWL_API_KEY`
   - `OPENAI_API_KEY`
   - `AGENTMAIL_API_KEY`
   (The AgentMail inbox auto-creates on first send; verify in dashboard Data → `config` afterwards.)
3. Have an email inbox open in another tab (use your own address for the demo watch).

## The 2:30 demo script

**0:00–0:20 — the problem.** "Companies change their terms, prices, and cancellation policies quietly. FinePrint is the watchdog for the fine print."

**0:20–0:50 — create a watch (live).** On the dashboard, fill the form:
- URL: a real policy page, e.g. `https://www.spotify.com/us/legal/end-user-agreement/` (or any pricing/terms page)
- Concern: `Alert me if the cancellation fee increases or they add new fees`
- Email: your own address
- Cadence: Every 6 hours
- Submit → watch appears instantly (realtime). **Check your email tab: the "watch confirmed" email from AgentMail arrives within seconds.** Show it on camera.

**0:50–1:40 — run a check (live).** Click **"Check now"** on the watch card.
- Status flips to "Checking…" then "No changes" or "Change detected" — all live, no refresh.
- Open the watch → snapshot history shows the baseline snapshot with its excerpt.
- Narrate the loop: *Firecrawl scraped the page → hash compared → OpenAI read the policy against my concern → no trigger this time.*

**1:40–2:10 — trigger an alert (live).** Two honest options:
- *Option A (fastest):* create a second watch on a page you control, or pick a concern the current text already violates, e.g. concern: `Alert me if there is any mention of automatic renewal or price increases` on a subscription terms page — the baseline analysis will trigger and **the alert email arrives live**. Show the email + the red "Change detected" badge + the alert in the feed with OpenAI's explanation.
- *Option B:* temporarily edit concern wording between two manual checks on a page that changed.

**2:10–2:30 — architecture + close.** Show the dashboard's realtime updates (open two tabs if you want the wow), then the stack slide: Convex (DB, functions, cron, realtime, hosting) · Firecrawl (scrape) · OpenAI (concern judgment) · AgentMail (emails). "The fine print finally has a watchdog."

## If something fails live

Don't hide it — the app surfaces errors honestly (scrape failures, missing keys show as watch error states with the reason). Narrate the error state as a feature: "and if a check ever fails, you see exactly why."

## Post-demo checklist

- [ ] Public GitHub repo with this README + `hackathon.md` in root
- [ ] Live URL is a public `*.convex.site` URL (no localhost)
- [ ] Video < 3 min, clicks through the real product, posted + linked
- [ ] Social post on X/LinkedIn about the build
- [ ] Submission filed at the hackathon's submission URL before 12:00 PM PT
