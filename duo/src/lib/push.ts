import "server-only";
import webpush from "web-push";
import { db } from "./db";

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  configured = true;
  return true;
}

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };

/** Send to every device of the given users. Expired subscriptions are pruned. */
export async function pushToUsers(userIds: string[], payload: PushPayload) {
  if (!userIds.length || !configure()) return;
  const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 },
        );
      } catch (e: unknown) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        else console.warn("[push] failed", code);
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
