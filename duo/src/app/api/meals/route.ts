import { db } from "@/lib/db";
import { handle, parse, requireHousehold } from "@/lib/api";
import { MealIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

export const GET = handle(async (req: Request) => {
  const { householdId } = await requireHousehold();
  const u = new URL(req.url);
  const from = u.searchParams.get("from") ?? "0000-00-00";
  const to = u.searchParams.get("to") ?? "9999-99-99";
  return db.meal.findMany({ where: { householdId, date: { gte: from, lte: to } }, orderBy: [{ date: "asc" }, { slot: "asc" }] });
});

export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const body = await parse(req, MealIn);
  const m = await db.meal.create({ data: { ...body, recipeUrl: body.recipeUrl || null, householdId } });
  await publish({ householdId, entity: "meals", actorId: user.id, id: m.id });
  return m;
});
