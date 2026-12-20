import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { ListPatch } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const r = await db.list.updateMany({ where: { id, householdId }, data: await parse(req, ListPatch) });
  if (!r.count) throw new HttpError(404, "List not found");
  await publish({ householdId, entity: "lists", actorId: user.id, id });
  return { ok: true };
});

export const DELETE = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const onlyChecked = new URL(req.url).searchParams.get("checked") === "1";
  if (!(await db.list.findFirst({ where: { id, householdId } }))) throw new HttpError(404, "List not found");
  if (onlyChecked) await db.listItem.deleteMany({ where: { listId: id, checked: true } });
  else await db.list.delete({ where: { id } });
  await publish({ householdId, entity: "lists", actorId: user.id, id });
  return { ok: true };
});
