import "server-only";
import webpush from "web-push";
import { db } from "./db";

type Vapid = { publicKey: string; privateKey: string };
let cached: Promise<Vapid> | null = null;

/**
 * VAPID keys: taken from env if set, otherwise generated once on first use and
 * stored in the database, so a fresh deploy needs no manual key setup.
 */
export function vapidKeys(): Promise<Vapid> {
  if (cached) return cached;
  cached = (async () => {
    const envPub = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const envPriv = process.env.VAPID_PRIVATE_KEY;
    if (envPub && envPriv) return { publicKey: envPub, privateKey: envPriv };
    const row = await db.appConfig.findUnique({ where: { key: "vapid" } });
    if (row) return JSON.parse(row.value) as Vapid;
    const fresh = webpush.generateVAPIDKeys();
    // createMany+skipDuplicates: if two instances race, the first one wins.
    await db.appConfig.createMany({ data: [{ key: "vapid", value: JSON.stringify(fresh) }], skipDuplicates: true });
    const winner = await db.appConfig.findUniqueOrThrow({ where: { key: "vapid" } });
    return JSON.parse(winner.value) as Vapid;
  })().catch((e) => {
    cached = null;
    throw e;
  });
  return cached;
}

function subject() {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
  const app = process.env.APP_URL || (domain ? `https://${domain}` : "");
  return app.startsWith("https://") ? app : "mailto:duo@example.com";
}

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };

/** Send to every device of the given users. Expired subscriptions are pruned. */
export async function pushToUsers(userIds: string[], payload: PushPayload) {
  if (!userIds.length) return;
  const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  if (!subs.length) return;
  const { publicKey, privateKey } = await vapidKeys();
  const vapidDetails = { subject: subject(), publicKey, privateKey };
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60, vapidDetails });
      } catch (e: unknown) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        if (err.statusCode === 404 || err.statusCode === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        else console.warn("[push] failed", err.statusCode ?? "", err.body || err.message || "");
      }
    }),
  );
}

/** Notify the *other* members of a household (not the person who made the change). */
export async function pushToPartners(householdId: string, actorId: string, payload: PushPayload, onlyIds?: string[]) {
  const members = await db.user.findMany({ where: { householdId }, select: { id: true } });
  let ids = members.map((m) => m.id).filter((id) => id !== actorId);
  if (onlyIds?.length) ids = ids.filter((id) => onlyIds.includes(id));
  await pushToUsers(ids, payload);
}
