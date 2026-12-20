import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { PhotoPatch } from "@/lib/schemas";
import { storage } from "@/lib/storage";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const id = (await params).id;
  const r = await db.photo.updateMany({ where: { id, householdId }, data: await parse(req, PhotoPatch) });
  if (!r.count) throw new HttpError(404, "Photo not found");
  await publish({ householdId, entity: "photos", actorId: user.id, id });
  return { ok: true };
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { householdId, user } = await requireHousehold();
  const p = await db.photo.findFirst({ where: { id: (await params).id, householdId } });
  if (!p) throw new HttpError(404, "Photo not found");
  await db.photo.delete({ where: { id: p.id } });
  if (!p.storageKey.startsWith("demo:")) await storage.remove(p.storageKey);
  await publish({ householdId, entity: "photos", actorId: user.id, id: p.id });
  return { ok: true };
});
