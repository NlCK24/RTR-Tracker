import { db } from "@/lib/db";
import { handle, HttpError } from "@/lib/api";
import { pushToUsers } from "@/lib/push";
import { fmtTime, dayKey } from "@/lib/dates";
import { renewWatches, syncAccount } from "@/lib/calendar/sync";

/**
 * Hit every ~5 minutes from any scheduler (Vercel Cron, GitHub Actions, crontab):
 *   curl -X POST -H "authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/reminders
 * - pushes a reminder ~15 min before each timed event
 * - once each morning (first run after 8am server time) pushes today's due chores
 * - re-syncs calendars that haven't synced in 30 min and renews Google webhooks
 */
export const POST = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
  const now = new Date();

  const soon = await db.event.findMany({
    where: { allDay: false, rrule: null, reminderSentAt: null, start: { gte: now, lte: new Date(now.getTime() + 15 * 60_000) } },
    include: { household: { select: { members: { select: { id: true } } } } },
  });
  for (const e of soon) {
    const to = e.assigneeIds.length ? e.assigneeIds : e.household.members.map((m) => m.id);
    await pushToUsers(to, { title: `⏰ ${e.title}`, body: `Starts at ${fmtTime(e.start)}${e.location ? ` · ${e.location}` : ""}`, url: `/calendar?event=${e.id}`, tag: `rem-${e.id}` });
    await db.event.update({ where: { id: e.id }, data: { reminderSentAt: now } });
  }

  let chores = 0;
  if (now.getHours() === 8 && now.getMinutes() < 5) {
    const today = dayKey(now);
    const due = await db.task.findMany({ where: { dueDate: today, completedAt: null }, include: { household: { select: { members: { select: { id: true } } } } } });
    const byUser = new Map<string, string[]>();
    for (const t of due)
      for (const u of t.assigneeIds.length ? t.assigneeIds : t.household.members.map((m) => m.id))
        byUser.set(u, [...(byUser.get(u) ?? []), t.title]);
    for (const [u, titles] of byUser) {
      chores++;
      await pushToUsers([u], { title: `🧹 ${titles.length} chore${titles.length > 1 ? "s" : ""} today`, body: titles.slice(0, 4).join(", "), url: "/tasks", tag: "chores" });
    }
  }

  const stale = await db.calendarAccount.findMany({ where: { OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now.getTime() - 30 * 60_000) } }] }, select: { id: true } });
  for (const a of stale) await syncAccount(a.id).catch(() => {});
  await renewWatches().catch(() => {});

  return { reminders: soon.length, choreDigests: chores, synced: stale.length };
});
