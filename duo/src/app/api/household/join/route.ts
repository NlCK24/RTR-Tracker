import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { JoinIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";
import { COLOR_KEYS } from "@/lib/colors";
import { clientIp, rateLimited } from "@/lib/ratelimit";

const MAX_MEMBERS = 2; // it's a couples app — bump if you want roommates/kids

export const POST = handle(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  if (user.householdId) throw new HttpError(409, "You're already in a household.");
  if (rateLimited(`join:${clientIp(req)}`, 10, 15 * 60_000)) throw new HttpError(429, "Too many tries. Wait a few minutes.");
  const { code } = await parse(req, JoinIn);
  const hh = await db.household.findUnique({ where: { inviteCode: code }, include: { members: true } });
  if (!hh) throw new HttpError(404, "That invite code didn't match a household.");
  if (hh.members.length >= MAX_MEMBERS) throw new HttpError(409, "This household is already full.");

  // Pick a color that differs from the partner's.
  const taken = new Set(hh.members.map((m) => m.color));
  const color = taken.has(user.color) ? COLOR_KEYS.find((c) => c !== "mint" && !taken.has(c))! : user.color;
  await db.user.update({ where: { id: user.id }, data: { householdId: hh.id, color } });
  await publish({ householdId: hh.id, entity: "household", actorId: user.id });
  await pushToPartners(hh.id, user.id, { title: "You're paired! 💞", body: `${user.name} joined ${hh.name}.`, url: "/calendar" });
  return { ok: true };
});
