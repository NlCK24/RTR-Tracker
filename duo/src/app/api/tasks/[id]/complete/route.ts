import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { publish } from "@/lib/realtime";
import { dayKey, nextOccurrence } from "@/lib/dates";

type P = { params: Promise<{ id: string }> };

/**
 * Complete a task. One-off tasks are marked done; recurring chores log the
 * completion and roll their due date forward. Either way points are credited
 * to whoever tapped the checkbox.
 */
export const POST = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const t = await db.task.findFirst({ where: { id, householdId } });
  if (!t) throw new HttpError(404, "Task not found");
  if (t.completedAt) return t;

  const out = await db.$transaction(async (tx) => {
    await tx.taskCompletion.create({ data: { taskId: t.id, userId: user.id, points: t.points, dueDate: t.dueDate } });
    if (t.recurrence === "NONE") return tx.task.update({ where: { id }, data: { completedAt: new Date(), completedById: user.id } });
    let next = nextOccurrence(t.dueDate ?? dayKey(new Date()), t.recurrence);
    const today = dayKey(new Date());
    // If it was overdue, skip ahead to the next occurrence after today.
    for (let i = 0; next <= today && i < 400; i++) next = nextOccurrence(next, t.recurrence);
    return tx.task.update({ where: { id }, data: { dueDate: next } });
  });
  await publish({ householdId, entity: "tasks", actorId: user.id, id });
  if (t.points) await publish({ householdId, entity: "rewards", actorId: user.id });
  return out;
});
