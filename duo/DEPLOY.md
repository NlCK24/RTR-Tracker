# Deploying Duo to Railway (about 15 minutes)

You'll end up with Duo at an `https://….up.railway.app` address that both iPhones install from.

**What you need:** a GitHub login and a card for Railway's Hobby plan. That's $5/month, which includes $5 of usage. A two-person app like this normally stays inside that.

**What you set by hand:** one variable, the database link. The server handles migrations, notification keys and reminders on its own.

---

## 1. Create the project

1. Go to **railway.com** and sign in with GitHub.
2. Click **New Project → Deploy from GitHub repo**.
   - If Railway can't see `RTR-Tracker`, click **Configure GitHub App** and give it access to that repo.
3. Pick **RTR-Tracker**. Railway creates a service and starts a build. **That first build will fail, which is expected:** the app lives in the `duo/` folder, and step 2 points Railway at it.

## 2. Point the service at the `duo/` folder

Open the service, then its **Settings** tab:

| Setting | Value |
|---|---|
| **Source → Root Directory** | `/duo` |
| **Source → Branch** | `claude/exciting-hypatia-cac9oo` (or `main`, once this is merged) |
| **Config-as-code → Railway Config File** | `/duo/railway.json` |

`railway.json` sets the rest:
- build with `npm run build`, start with `npm run start:prod` (runs migrations, then starts the server)
- health check at `/api/health`, restart on failure, one instance
- redeploy only when files under `duo/` change, so commits to the tracker site don't trigger a deploy

## 3. Add the database

1. In the project canvas, click **+ Create → Database → PostgreSQL**.
2. Open your **Duo service → Variables → New Variable**:
   - Name: `DATABASE_URL`
   - Value: `${{Postgres.DATABASE_URL}}` (or click **Add Reference** and pick Postgres → `DATABASE_URL`)

That's the only variable.

## 4. Give it a web address

**Settings → Networking → Generate Domain.** If Railway asks for a port, accept the one it suggests. The app listens on whatever `PORT` Railway provides.

## 5. Deploy and check

1. Click **Deploy**, or it redeploys by itself after the changes above. Wait for the green **Active** badge. The first build takes 2–4 minutes.
2. Open `https://YOUR-DOMAIN/api/health`. You should see `{"ok":true}`.
3. In **Deploy Logs**, look for:
   ```
   All migrations have been successfully applied.
   [scheduler] reminders every 60s
   ✓ Ready
   ```

## 6. Set it up on both iPhones

**You (first):**
1. Open `https://YOUR-DOMAIN` in **Safari** → **Create an account**.
2. **Start our space** → name it. Untick "demo data" if you'd rather start empty; you can also clear it later in More → Settings.
3. Copy the invite code shown in **More**, or tap **Share invite**.

**Your girlfriend:**
1. Open the invite link (or the site) in **Safari** → create an account → **Join my partner** → enter the code.

**Both of you:**
1. In Safari tap **Share** (the square with an arrow) → **Add to Home Screen** → **Add**.
2. Open **Duo from the Home Screen icon**. It opens full-screen with no Safari bars.
3. Go to **More → Notifications** and turn it on, then tap **Allow**. You'll get a "Notifications on 🔔" test right away.
4. Optional: **More → Settings → Appearance** to choose Auto, Light or Dark.

Notifications only work when Duo is opened from the Home Screen icon, on iOS 16.4 or later. That's an Apple rule, not a Duo setting.

---

## Optional extras

- **Your own domain:** go to Settings → Networking → **Custom Domain** and add the CNAME record Railway shows at your registrar. Each of you then removes the old Home Screen icon, re-adds it from the new address, and turns notifications on again (iOS ties them to the address).
- **Database backups:** open the Postgres service → **Backups** to turn on scheduled backups.
- **Lock down sign-ups:** once you're both in, there's nothing to join anyway, since households cap at 2 people. If you want sign-up fully closed, ask and I'll add an invite-only switch.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Build says "no start command" / can't find `package.json` | Root Directory isn't `/duo`. Fix it in step 2. |
| Build ignores `railway.json` (no health check, wrong start command) | The Config File path must be the absolute `/duo/railway.json` |
| Deploy fails health check, logs show `P1001: Can't reach database` | `DATABASE_URL` is missing or isn't the `${{Postgres.DATABASE_URL}}` reference |
| No "Notifications" toggle / says "Add Duo to your Home Screen first" | Open Duo from the Home Screen icon, not from Safari |
| Notifications stopped after changing domains | Turn them off and on again in More on each phone |
| Partner's changes don't appear until reopening | Check the green dot next to the household name. If it's gray, the live connection is reconnecting; pull down to refresh. |

## Updating later

Every push to the branch Railway watches (with changes under `duo/`) redeploys automatically. Database migrations run on start, and your data is kept.
