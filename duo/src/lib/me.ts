import "server-only";
import { db } from "./db";
import { hasDemo } from "./demo";
import type { User } from "@prisma/client";

export async function loadMe(user: User) {
  const pub = { id: user.id, name: user.name, email: user.email, color: user.color };
  if (!user.householdId) return { user: pub, household: null, members: [] };
  const [household, members, demo] = await Promise.all([
    db.household.findUnique({ where: { id: user.householdId } }),
    db.user.findMany({ where: { householdId: user.householdId }, select: { id: true, name: true, color: true }, orderBy: { createdAt: "asc" } }),
    hasDemo(db, user.householdId),
  ]);
  return {
    user: pub,
    household: household && { id: household.id, name: household.name, inviteCode: household.inviteCode, latitude: household.latitude, longitude: household.longitude, timezone: household.timezone, hasDemo: demo },
    members,
  };
}
