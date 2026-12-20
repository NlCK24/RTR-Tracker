# Duo — a couples' life organizer (mobile‑first PWA)

A shared calendar, chores with reward stars, a weekly meal planner and live grocery lists, made for **two iPhones**. Everything either of you adds syncs to the other phone instantly. It runs on Duo's own server and doesn't need Google or iCloud. Its look and features are inspired by the Skylight Calendar 2: soft pastel color‑coded blocks, member filter pills, and a "Sidekick" quick-add button. It is rebuilt for one-handed phone use, with a bottom nav, a floating `+` button and slide-up sheets.

```
Calendar · Tasks · Meals · Lists · More (Rewards, pairing, notifications, appearance)
```

## Quick start (local)

```bash
cd duo
cp .env.example .env            # defaults work with the docker-compose database
docker compose up -d            # Postgres 16 on :5432 (or point DATABASE_URL at your own)
npm install
npm run db:deploy               # apply migrations (`npm run db:migrate` after schema changes)
npm run db:seed                 # optional: demo couple alex@demo.duo / sam@demo.duo, password demo1234
npm run dev                     # http://localhost:3000
```

Open it in your phone-sized browser window, or on your phone over your LAN. Service workers and push need HTTPS, so for real phone testing use a tunnel (`cloudflared`, `ngrok`) or deploy.

**First run without the seed:** sign up → *Start our space* (leave "Fill it with demo data" on) → share the 6‑letter invite code or the `/join/CODE` link → your partner signs up and taps *Join my partner*. Remove the samples any time in **More → Settings → Clear demo data**. Only rows flagged `isDemo` are deleted, so your own data stays.

## Put it on your iPhones

1. Deploy it (see [DEPLOY.md](./DEPLOY.md)).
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

## Deploy

**Follow [DEPLOY.md](./DEPLOY.md).** It's a click-by-click Railway checklist, about 15 minutes. The only setting you provide is the database link.

`npm run start:prod` applies database migrations, then starts the server. What the server does by itself:
- **Notification keys:** if `VAPID_*` isn't set, it generates a key pair on first boot and stores it in the database (`AppConfig`).
- **Reminders:** a built-in scheduler (`src/scheduler.ts`, started from `src/instrumentation.ts`) runs every minute. It sends a reminder 15 minutes before timed events (repeating ones included) and an 8am chore digest in your household's time zone, which the phones report automatically. A Postgres advisory lock plus per-send bookkeeping mean nothing goes out twice.
- **Health check:** `GET /api/health` checks the database connection.

## Environment

| Variable | Needed? | Purpose |
|---|---|---|
| `DATABASE_URL` | **yes** | Postgres. On Railway: `${{Postgres.DATABASE_URL}}` |
| `DIRECT_URL` | no | Non-pooled URL for the realtime `LISTEN` connection, only if `DATABASE_URL` goes through PgBouncer |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | no | Pin your own Web Push keys (`npm run vapid`). Otherwise they're generated on first boot. |
| `APP_URL` | no | Public URL. Defaults to `https://$RAILWAY_PUBLIC_DOMAIN`. |
| `CRON_SECRET`, `DISABLE_SCHEDULER` | no | For hosts without a long-running process: disable the built-in scheduler and call `POST /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET` instead |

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
