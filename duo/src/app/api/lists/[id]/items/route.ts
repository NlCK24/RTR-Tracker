import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { ItemIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { householdId, user } = await requireHousehold();
  const listId = (await params).id;
  if (!(await db.list.findFirst({ where: { id: listId, householdId } }))) throw new HttpError(404, "List not found");
  const { id, ...body } = await parse(req, ItemIn);
  // Clients may supply the id so optimistic rows reconcile without flicker.
  const item = await db.listItem.create({ data: { ...body, ...(id ? { id } : {}), listId, createdById: user.id } });
  await publish({ householdId, entity: "lists", actorId: user.id, id: listId });
  return item;
});
