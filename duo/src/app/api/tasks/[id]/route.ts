import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { TaskPatch } from "@/lib/schemas";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const t = await db.task.findFirst({ where: { id, householdId } });
  if (!t) throw new HttpError(404, "Task not found");
  const { completed, ...rest } = await parse(req, TaskPatch);
  const data: Record<string, unknown> = { ...rest };
  if (completed === false) Object.assign(data, { completedAt: null, completedById: null });
  const out = await db.task.update({ where: { id }, data });
  await publish({ householdId, entity: "tasks", actorId: user.id, id });
  const added = (rest.assigneeIds ?? []).filter((a) => !t.assigneeIds.includes(a));
  if (added.length) await pushToPartners(householdId, user.id, { title: `✅ ${user.name} assigned you a chore`, body: out.title, url: "/tasks" }, added);
  return out;
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const r = await db.task.deleteMany({ where: { id, householdId } });
  if (!r.count) throw new HttpError(404, "Task not found");
  await publish({ householdId, entity: "tasks", actorId: user.id, id });
  return { ok: true };
});
