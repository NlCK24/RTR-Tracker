import { db } from "@/lib/db";
import { handle, parse, requireHousehold } from "@/lib/api";
import { TaskIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";

export const GET = handle(async () => {
  const { householdId } = await requireHousehold();
  const tasks = await db.task.findMany({
    where: { householdId },
    orderBy: [{ completedAt: { sort: "asc", nulls: "first" } }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    include: { completions: { orderBy: { createdAt: "desc" }, take: 1, select: { userId: true, createdAt: true, dueDate: true } } },
  });
  return tasks.map(({ completions, ...t }) => ({ ...t, lastCompletion: completions[0] ?? null }));
});

export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const body = await parse(req, TaskIn);
  const t = await db.task.create({ data: { ...body, householdId, createdById: user.id } });
  await publish({ householdId, entity: "tasks", actorId: user.id, id: t.id });
  if (t.assigneeIds.length)
    await pushToPartners(householdId, user.id, { title: `✅ New chore from ${user.name}`, body: t.title, url: "/tasks", tag: `task-${t.id}` }, t.assigneeIds);
  return t;
});
