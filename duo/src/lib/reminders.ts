import "server-only";
import { RRule } from "rrule";
import { db } from "./db";
import { pushToUsers } from "./push";

const LEAD_MIN = 15; // remind this many minutes before an event
const DIGEST_HOUR = 8; // morning chore digest, household-local time

/** Local date/time parts for an IANA zone (falls back to UTC on a bad zone). */
function localParts(now: Date, tz: string | null) {
  let zone = tz || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), zone };
}

function timeIn(d: Date, zone: string) {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
}

/**
 * One reminders pass. Safe to call every minute, from several instances at once:
 * a Postgres advisory lock makes only one runner do the work, and every send
 * is recorded so nothing goes out twice.
 */
export async function runReminders(now = new Date()) {
  return db.$transaction(
    async (tx) => {
      const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(424242) AS locked`;
      if (!locked) return { skipped: true, reminders: 0, digests: 0 };

      const horizon = new Date(now.getTime() + LEAD_MIN * 60_000);
      let reminders = 0;
      let digests = 0;

      // ---- Event reminders (one-off and recurring) ----
      const events = await tx.event.findMany({
        where: {
          allDay: false,
          OR: [{ rrule: null, start: { gte: now, lte: horizon } }, { rrule: { not: null }, start: { lte: horizon } }],
        },
        include: { household: { select: { timezone: true, members: { select: { id: true } } } } },
      });
      for (const e of events) {
        let occ: Date | null = e.start;
        if (e.rrule) {
          try {
            const rule = new RRule({ ...RRule.parseString(e.rrule.replace(/^RRULE:/, "")), dtstart: e.start });
            occ = rule.between(now, horizon, true)[0] ?? null;
          } catch {
            occ = null;
          }
        }
        if (!occ || occ < now || occ > horizon) continue;
        if (e.reminderSentAt && e.reminderSentAt >= occ) continue; // already reminded for this occurrence
        const to = e.assigneeIds.length ? e.assigneeIds : e.household.members.map((m) => m.id);
        const zone = localParts(now, e.household.timezone).zone;
        await pushToUsers(to, {
          title: `⏰ ${e.title}`,
          body: `Starts at ${timeIn(occ, zone)}${e.location ? ` · ${e.location}` : ""}`,
          url: `/calendar?event=${e.id}`,
          tag: `rem-${e.id}`,
        });
        await tx.event.update({ where: { id: e.id }, data: { reminderSentAt: occ } });
        reminders++;
      }

      // ---- Morning chore digest, at DIGEST_HOUR in each household's own time zone ----
      const households = await tx.household.findMany({ select: { id: true, timezone: true, digestSentOn: true, members: { select: { id: true } } } });
      for (const h of households) {
        const { day, hour } = localParts(now, h.timezone);
        if (hour < DIGEST_HOUR || h.digestSentOn === day) continue;
        await tx.household.update({ where: { id: h.id }, data: { digestSentOn: day } });
        const due = await tx.task.findMany({ where: { householdId: h.id, completedAt: null, dueDate: { lte: day } } });
        const byUser = new Map<string, string[]>();
        for (const t of due) for (const u of t.assigneeIds.length ? t.assigneeIds : h.members.map((m) => m.id)) byUser.set(u, [...(byUser.get(u) ?? []), t.title]);
        for (const [u, titles] of byUser) {
          await pushToUsers([u], { title: `🧹 ${titles.length} chore${titles.length > 1 ? "s" : ""} today`, body: titles.slice(0, 4).join(", "), url: "/tasks", tag: "chores" });
          digests++;
        }
      }
      return { skipped: false, reminders, digests };
    },
    { timeout: 55_000 },
  );
}
