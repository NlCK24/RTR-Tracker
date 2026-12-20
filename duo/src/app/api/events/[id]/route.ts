import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { EventPatch } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

async function own(id: string, householdId: string) {
  const ev = await db.event.findFirst({ where: { id, householdId } });
  if (!ev) throw new HttpError(404, "Event not found");
  return ev;
}

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const ev = await own((await params).id, householdId);
  const body = await parse(req, EventPatch);
  // Synced events are read-only except for who they belong to / color.
  const data = ev.source !== "GOOGLE" ? body : { assigneeIds: body.assigneeIds, color: body.color };
  const out = await db.event.update({ where: { id: ev.id }, data: { ...data, reminderSentAt: null } });
  if (out.end < out.start) throw new HttpError(400, "End must be after start");
  await publish({ householdId, entity: "events", actorId: user.id, id: ev.id });
  return out;
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const ev = await own((await params).id, householdId);
  if (ev.source === "GOOGLE") throw new HttpError(400, "Synced events are deleted in their source calendar.");
  await db.event.delete({ where: { id: ev.id } });
  await publish({ householdId, entity: "events", actorId: user.id, id: ev.id });
  return { ok: true };
});
