import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { adapterFor } from "@/lib/calendar/registry";
import { syncAccount } from "@/lib/calendar/sync";
import { publish } from "@/lib/realtime";

type P = { params: Promise<{ id: string }> };

async function mine(id: string, userId: string) {
  const acc = await db.calendarAccount.findFirst({ where: { id, userId } });
  if (!acc) throw new HttpError(404, "Calendar not found (you can only manage your own connections)");
  return acc;
}

/** Sync now. */
export const POST = handle(async (_req: Request, { params }: P) => {
  const { user } = await requireHousehold();
  const acc = await mine((await params).id, user.id);
  try {
    return await syncAccount(acc.id);
  } catch (e) {
    throw new HttpError(502, e instanceof Error ? e.message : "Sync failed");
  }
});

/** Disconnect: stop webhook, revoke token, remove imported events. */
export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { user, householdId } = await requireHousehold();
  const acc = await mine((await params).id, user.id);
  const a = adapterFor(acc.provider);
  await a.stopWatch?.(acc).catch(() => {});
  await a.revoke?.(acc).catch(() => {});
  await db.calendarAccount.delete({ where: { id: acc.id } }); // cascades to its events
  await publish({ householdId, entity: "events", actorId: user.id });
  return { ok: true };
});
