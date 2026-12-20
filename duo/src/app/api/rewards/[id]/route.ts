import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { publish } from "@/lib/realtime";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { householdId, user } = await requireHousehold();
  const r = await db.reward.deleteMany({ where: { id: (await params).id, householdId } });
  if (!r.count) throw new HttpError(404, "Reward not found");
  await publish({ householdId, entity: "rewards", actorId: user.id });
  return { ok: true };
});
