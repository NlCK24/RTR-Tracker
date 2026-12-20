import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { inviteCode } from "@/lib/crypto";
import { HouseholdIn, HouseholdPatch } from "@/lib/schemas";
import { seedDemo } from "@/lib/demo";
import { publish } from "@/lib/realtime";

/** Create a household for the signed-in user (they become member #1). */
export const POST = handle(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  if (user.householdId) throw new HttpError(409, "You're already in a household.");
  const { name, withDemo, tzOffset, timezone } = await parse(req, HouseholdIn);
  const hh = await db.household.create({ data: { name, timezone, inviteCode: inviteCode(), members: { connect: { id: user.id } } } });
  if (withDemo) await seedDemo(db, hh.id, { me: user.id, partner: null }, tzOffset);
  return { ok: true, inviteCode: hh.inviteCode };
});

export const PATCH = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const body = await parse(req, HouseholdPatch);
  await db.household.update({ where: { id: householdId }, data: body });
  await publish({ householdId, entity: "household", actorId: user.id });
  return { ok: true };
});

/** Rotate the invite code (e.g. after pairing, so the old link stops working). */
export const PUT = handle(async () => {
  const { householdId } = await requireHousehold();
  const hh = await db.household.update({ where: { id: householdId }, data: { inviteCode: inviteCode() } });
  return { inviteCode: hh.inviteCode };
});
