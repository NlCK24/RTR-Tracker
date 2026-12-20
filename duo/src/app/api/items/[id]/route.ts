import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { ItemPatch } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

async function own(id: string, householdId: string) {
  const item = await db.listItem.findFirst({ where: { id, list: { householdId } } });
  if (!item) throw new HttpError(404, "Item not found");
  return item;
}

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const item = await own((await params).id, householdId);
  const { checked, ...rest } = await parse(req, ItemPatch);
  const data: Record<string, unknown> = { ...rest };
  if (checked !== undefined) Object.assign(data, { checked, checkedById: checked ? user.id : null, checkedAt: checked ? new Date() : null });
  const out = await db.listItem.update({ where: { id: item.id }, data });
  await publish({ householdId, entity: "lists", actorId: user.id, id: item.listId });
  return out;
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const item = await own((await params).id, householdId);
  await db.listItem.delete({ where: { id: item.id } });
  await publish({ householdId, entity: "lists", actorId: user.id, id: item.listId });
  return { ok: true };
});
