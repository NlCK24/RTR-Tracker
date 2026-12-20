import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { MePatch } from "@/lib/schemas";
import { loadMe } from "@/lib/me";
import { publish } from "@/lib/realtime";
import { COLOR_KEYS } from "@/lib/colors";

/** Everything the shell needs: me, my household and its members. */
export const GET = handle(async () => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  return loadMe(user);
});

export const PATCH = handle(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  const body = await parse(req, MePatch);
  if (body.color && !COLOR_KEYS.includes(body.color as never)) throw new HttpError(400, "Unknown color");
  await db.user.update({ where: { id: user.id }, data: body });
  if (user.householdId) await publish({ householdId: user.householdId, entity: "household", actorId: user.id });
  return { ok: true };
});
