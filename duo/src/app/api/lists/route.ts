import { db } from "@/lib/db";
import { handle, parse, requireHousehold } from "@/lib/api";
import { ListIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

/** All lists with their items (households have few lists; this keeps the client simple). */
export const GET = handle(async () => {
  const { householdId } = await requireHousehold();
  return db.list.findMany({
    where: { householdId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { items: { orderBy: [{ checked: "asc" }, { createdAt: "asc" }] } },
  });
});

export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const count = await db.list.count({ where: { householdId } });
  const l = await db.list.create({ data: { ...(await parse(req, ListIn)), householdId, sortOrder: count } });
  await publish({ householdId, entity: "lists", actorId: user.id, id: l.id });
  return { ...l, items: [] };
});
