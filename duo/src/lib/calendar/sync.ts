import "server-only";
import { db } from "../db";
import { publish } from "../realtime";
import { adapterFor } from "./registry";

/** Pull one account and apply the diff to our Event table. Server-side only. */
export async function syncAccount(accountId: string) {
  const acc = await db.calendarAccount.findUnique({ where: { id: accountId } });
  if (!acc) return null;
  const adapter = adapterFor(acc.provider);
  try {
    const res = await adapter.pull(acc);
    await db.$transaction(async (tx) => {
      if (res.full) {
        const keep = res.upserts.map((u) => u.externalId);
        await tx.event.deleteMany({ where: { accountId: acc.id, externalId: { notIn: keep } } });
      }
      if (res.deletes.length) await tx.event.deleteMany({ where: { accountId: acc.id, externalId: { in: res.deletes } } });
      for (const e of res.upserts) {
        const data = {
          title: e.title,
          notes: e.notes ?? null,
          location: e.location ?? null,
          start: e.start,
          end: e.end,
          allDay: e.allDay,
        };
        await tx.event.upsert({
          where: { accountId_externalId: { accountId: acc.id, externalId: e.externalId } },
          update: data,
          create: {
            ...data,
            householdId: acc.householdId,
            accountId: acc.id,
            externalId: e.externalId,
            source: acc.provider === "GOOGLE" ? "GOOGLE" : "ICS",
            assigneeIds: [acc.userId],
            createdById: acc.userId,
          },
        });
      }
      await tx.calendarAccount.update({
        where: { id: acc.id },
        data: { syncToken: res.nextSyncToken ?? acc.syncToken, lastSyncedAt: new Date(), lastError: null },
      });
    }, { timeout: 60_000 });
    await publish({ householdId: acc.householdId, entity: "events" });
    return { upserts: res.upserts.length, deletes: res.deletes.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.calendarAccount.update({ where: { id: acc.id }, data: { lastError: msg.slice(0, 500) } });
    throw e;
  }
}

/** Renew Google push channels that expire within a day. Call from cron. */
export async function renewWatches() {
  const soon = new Date(Date.now() + 864e5);
  const accs = await db.calendarAccount.findMany({
    where: { OR: [{ watchExpiresAt: null }, { watchExpiresAt: { lt: soon } }] },
  });
  for (const acc of accs) {
    const a = adapterFor(acc.provider);
    if (!a.watch) continue;
    try {
      await a.stopWatch?.(acc);
      const w = await a.watch(acc);
      if (w)
        await db.calendarAccount.update({
          where: { id: acc.id },
          data: { watchChannelId: w.channelId, watchResourceId: w.resourceId, watchToken: w.token, watchExpiresAt: w.expiresAt },
        });
    } catch (e) {
      console.warn("[calendar] watch renew failed", acc.id, e);
    }
  }
}
