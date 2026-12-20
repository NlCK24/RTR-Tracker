import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { MealPatch } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  if (!(await db.meal.findFirst({ where: { id, householdId } }))) throw new HttpError(404, "Meal not found");
  const body = await parse(req, MealPatch);
  const m = await db.meal.update({ where: { id }, data: { ...body, recipeUrl: body.recipeUrl === "" ? null : body.recipeUrl } });
  await publish({ householdId, entity: "meals", actorId: user.id, id });
  return m;
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const r = await db.meal.deleteMany({ where: { id, householdId } });
  if (!r.count) throw new HttpError(404, "Meal not found");
  await publish({ householdId, entity: "meals", actorId: user.id, id });
  return { ok: true };
});
