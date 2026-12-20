import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";

/**
 * One tap: push a meal's ingredients onto the household grocery list.
 * Skips anything already on the list and unchecked (case-insensitive).
 */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { householdId, user } = await requireHousehold();
  const meal = await db.meal.findFirst({ where: { id: (await params).id, householdId } });
  if (!meal) throw new HttpError(404, "Meal not found");
  let list = await db.list.findFirst({ where: { householdId, kind: "GROCERY" }, orderBy: { sortOrder: "asc" } });
  if (!list) list = await db.list.create({ data: { householdId, name: "Groceries", emoji: "🛒", kind: "GROCERY" } });

  const existing = await db.listItem.findMany({ where: { listId: list.id, checked: false }, select: { text: true } });
  const have = new Set(existing.map((e) => e.text.trim().toLowerCase()));
  const fresh = meal.ingredients.filter((i) => !have.has(i.trim().toLowerCase()));
  if (fresh.length)
    await db.listItem.createMany({ data: fresh.map((text) => ({ listId: list.id, text, sourceMealId: meal.id, createdById: user.id })) });
  await publish({ householdId, entity: "lists", actorId: user.id, id: list.id });
  if (fresh.length)
    await pushToPartners(householdId, user.id, { title: "🛒 Grocery list updated", body: `${fresh.length} items for ${meal.title}`, url: `/lists?list=${list.id}`, tag: "grocery" });
  return { added: fresh.length, skipped: meal.ingredients.length - fresh.length, listId: list.id };
});
