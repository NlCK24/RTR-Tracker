# Duo — a couples' life organizer (mobile‑first PWA)

A shared calendar, chores with reward stars, a weekly meal planner and live grocery lists, made for **two iPhones**. Everything either of you adds syncs to the other phone instantly. It runs on Duo's own server and doesn't need Google or iCloud. Its look and features are inspired by the Skylight Calendar 2: soft pastel color‑coded blocks, member filter pills, and a "Sidekick" quick-add button. It is rebuilt for one-handed phone use, with a bottom nav, a floating `+` button and slide-up sheets.

```
Calendar · Tasks · Meals · Lists · More (Rewards, pairing, notifications, appearance)
```

## Quick start (local)

```bash
cd duo
cp .env.example .env            # then fill in the blanks (see below)
npm run vapid                   # -> NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
docker compose up -d            # Postgres 16 on :5432 (or point DATABASE_URL at your own)
npm install
npm run db:push                 # create tables (use db:migrate once you start versioning)
npm run db:seed                 # optional: demo couple alex@demo.duo / sam@demo.duo, password demo1234
npm run dev                     # http://localhost:3000
```

Open it in your phone-sized browser window, or on your phone over your LAN. Service workers and push need HTTPS, so for real phone testing use a tunnel (`cloudflared`, `ngrok`) or deploy.

**First run without the seed:** sign up → *Start our space* (leave "Fill it with demo data" on) → share the 6‑letter invite code or the `/join/CODE` link → your partner signs up and taps *Join my partner*. Remove the samples any time in **More → Settings → Clear demo data**. Only rows flagged `isDemo` are deleted, so your own data stays.

## Put it on your iPhones

1. Deploy somewhere with HTTPS (see *Deploy*).
2. On each iPhone, open the site in **Safari** → Share → **Add to Home Screen**. The app shows a reminder banner until you do.
3. Open Duo from the Home Screen icon, then turn on **More → Notifications**. iOS only allows Web Push for installed web apps, on iOS 16.4 or later.

What makes it feel native on iPhone:
- `display: standalone`, safe-area padding for the notch and home bar, and 16px inputs so iOS doesn't zoom.
- Light and dark **launch screens** for current iPhone sizes (`public/splash/`, linked as `apple-touch-startup-image`).
- The status bar color follows the theme.
- The service worker (`public/sw.js`) caches the app shell, shows an offline page, and handles push and notification taps (deep links like `/calendar?event=…`). It never caches `/api/*`.

## Dark mode

**More → Settings → Appearance** offers Auto, Light and Dark. Auto follows the iPhone's Light/Dark setting, including automatic switching at sunset.
- An inline script sets the theme before the first paint, so there's no flash.
- All colors are CSS variables (`src/app/globals.css`). The pastel event colors become muted jewel tones in dark mode.
- To add a color, add its light and dark values there and a key in `src/lib/colors.ts`.

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection used by Prisma |
| `DIRECT_URL` | Non‑pooled connection. Used for migrations and the realtime sync connection (`LISTEN`). Must not be PgBouncer in transaction mode. |
| `APP_URL` | Public origin, e.g. `https://duo.example.com` |
| `CRON_SECRET` | Bearer secret for `POST /api/cron/reminders` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push keys (`npm run vapid`) |

### Reminders and digests (cron)

Call the endpoint every ~5 minutes from Vercel Cron, a GitHub Actions schedule or crontab:

```bash
curl -X POST -H "authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/reminders"
```

It pushes a reminder about 15 minutes before timed events and sends a morning chore digest at 8am server time.

## Deploy

Any **long-running Node host** works best (Railway, Render, Fly.io, a VPS), with managed Postgres (Neon, Supabase, RDS…):

```bash
npm ci && npm run build && npm run db:deploy && npm start
```

- On serverless hosts (e.g. Vercel), the SSE stream is cut at the function's time limit. `EventSource` reconnects on its own, and the app refetches when it returns to the foreground, so it still works.

## Architecture

```
Phone (PWA)                         Next.js server                          Postgres
───────────                         ──────────────                          ────────
SWR cache ──fetch /api/*──────────▶ route handlers (zod-validated,          tables (Prisma)
  ▲  optimistic updates              household-scoped)  ── write ─────────▶
  │                                   └─ publish() ── pg_notify('duo_changes') ─┐
  └── EventSource /api/realtime ◀──── SSE ◀── LISTEN connection ◀─────────────┘
                                      └─ web-push ──▶ partner's phone (service worker)
```

- **Realtime:** every write calls `publish()`, which runs `pg_notify`. Each server instance holds one `LISTEN` connection and fans changes out over SSE to that household's phones. The client revalidates the matching SWR keys. Your own taps update instantly, without waiting for the server.
- **Auth:** email + password (bcrypt). Sessions are random 256-bit tokens in an httpOnly cookie, and only their SHA-256 hash is stored. Every API query is scoped to the caller's `householdId`, so an id from another household returns 404.
- **Pairing:** a household has a 6‑character invite code (you can rotate it) and holds at most 2 members. The person joining is automatically given a color different from their partner's.
- **Who:** `assigneeIds` empty means **Both** (mint). One id means that person's color. The header pills (Both / Me / Partner) filter every view, and shared items always show.
- **Sidekick:** quick capture in plain language that runs on the phone. "Date night Friday 8pm together", "Tacos for dinner Tuesday", "Buy oat milk, eggs and coffee" and "Remind me to book flights by Sunday" become an event, a meal, list items or a task (it uses `chrono-node`). It returns a typed `Intent`, so an LLM could replace `parseIntent` later without changing the UI.
- **Weather:** the phone calls Open-Meteo directly (no API key) using the household location (More → Settings) or the phone's location.

## File plan

```
duo/
├─ prisma/schema.prisma            data model (below)
├─ prisma/seed.ts                  demo couple
├─ public/
│  ├─ manifest.webmanifest, sw.js  PWA
│  ├─ icons/                       svg sources + 192/512/maskable/apple-touch PNGs
│  └─ splash/                      iPhone launch screens (light + dark)
└─ src/
   ├─ middleware.ts                redirect signed-out users to /login
   ├─ app/
   │  ├─ (auth)/login, signup, onboarding, join/[code]
   │  ├─ (app)/layout.tsx          server: load me+household → AppProvider + Shell
   │  ├─ (app)/calendar            Agenda / Day / 3‑Day timeline, month dot picker, swipe
   │  ├─ (app)/tasks               chores, recurrence, tap-to-complete burst, stars
   │  ├─ (app)/meals               rolling 7-day planner, one-tap → grocery list
   │  ├─ (app)/lists               live check-off, swipe-to-delete, multi-list
   │  ├─ (app)/more                pairing, notifications, appearance, settings
   │  │  └─ rewards                balances, redeem (advisory-locked), catalog
   │  └─ api/                      REST route handlers (see below)
   ├─ components/                  Shell (header/nav/FAB), BottomSheet, PullToRefresh,
   │  │                            Event/Task/Meal/Item sheets, Sidekick, Weather, InstallBanner
   │  └─ calendar/                 CalendarView, Timeline, Agenda, MonthPicker, layout
   └─ lib/
      ├─ auth.ts, api.ts, schemas.ts, crypto.ts, db.ts, me.ts
      ├─ realtime.ts (pg LISTEN/NOTIFY → SSE), push.ts (web-push)
      ├─ demo.ts (seed/clear, timezone-aware), dates.ts, colors.ts, sidekick.ts, theme-boot.ts
      └─ client/ api.ts, mutate.ts (optimistic), pwa.ts (SW, push), theme.ts, types.ts
```

### API

| Route | Methods |
|---|---|
| `/api/auth/{signup,login,logout}` | POST |
| `/api/me` | GET, PATCH (name, color) |
| `/api/household` | POST create · PATCH name/location · PUT rotate invite |
| `/api/household/join` · `/api/household/demo` | POST · POST load / DELETE clear |
| `/api/events?from&to` · `/api/events/:id` | GET (recurrences expanded), POST · PATCH, DELETE |
| `/api/tasks` · `/:id` · `/:id/complete` | GET, POST · PATCH, DELETE · POST |
| `/api/rewards` · `/:id` · `/:id/redeem` | GET balances+catalog, POST · DELETE · POST |
| `/api/meals?from&to` · `/:id` · `/:id/to-grocery` | GET, POST · PATCH, DELETE · POST |
| `/api/lists` · `/:id` · `/:id/items` · `/api/items/:id` | GET, POST · PATCH, DELETE(`?checked=1` clears) · POST · PATCH, DELETE |
| `/api/realtime` | GET (SSE) |
| `/api/push/subscribe` | POST, DELETE |
| `/api/cron/reminders` | POST (Bearer `CRON_SECRET`) |

## Data model

| Model | Key fields |
|---|---|
| `Household` | name, unique `inviteCode`, latitude/longitude (weather) |
| `User` | email, bcrypt `passwordHash`, palette `color`, `householdId` |
| `Session` | id = sha256(token), expiresAt |
| `Event` | start/end, `allDay` (UTC‑midnight dates, end exclusive), `assigneeIds[]`, `rrule`, `reminderSentAt`, `isDemo` |
| `Task` | `assigneeIds[]`, `dueDate` (YYYY‑MM‑DD), `recurrence` NONE/DAILY/WEEKLY/MONTHLY, `points`, `completedAt` |
| `TaskCompletion` | ledger: task, user, points, occurrence date → drives star balances |
| `Reward` / `RewardRedemption` | catalog with `cost` / ledger of spends |
| `Meal` | `date` (YYYY‑MM‑DD), `slot`, `ingredients[]`, `cookId`, `recipeUrl` |
| `List` / `ListItem` | kind GROCERY/TODO/OTHER · `checked`, `checkedById`, `sourceMealId` |
| `PushSubscription` | endpoint, p256dh, auth (per device) |

Day-only values (meals, task due dates) are stored as `YYYY-MM-DD` strings so they never drift across time zones. Demo data is generated in the phone's time zone, not the server's.

## Ideas for next slices

- Edit a single occurrence of a recurring event (store `EXDATE`/overrides).
- An LLM-backed Sidekick, and auto-extracting ingredients from a recipe URL.
- Subscribe to Duo from Apple Calendar (read-only `.ics` feed), if you ever want it there too.
- Passkeys or magic-link sign-in.
