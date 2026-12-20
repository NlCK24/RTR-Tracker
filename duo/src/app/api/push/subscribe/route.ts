import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { PushSubIn } from "@/lib/schemas";
import { pushToUsers } from "@/lib/push";

export const POST = handle(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  const { endpoint, keys } = await parse(req, PushSubIn);
  await db.pushSubscription.upsert({
    where: { endpoint },
    update: { userId: user.id, p256dh: keys.p256dh, auth: keys.auth },
    create: { userId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth },
  });
  await pushToUsers([user.id], { title: "Notifications on 🔔", body: "You'll hear about new plans, chores and reminders.", url: "/more" });
  return { ok: true };
});

export const DELETE = handle(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await db.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  return { ok: true };
});
