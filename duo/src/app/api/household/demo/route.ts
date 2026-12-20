import { db } from "@/lib/db";
import { handle, requireHousehold } from "@/lib/api";
import { clearDemo, hasDemo, seedDemo } from "@/lib/demo";
import { publish, type Entity } from "@/lib/realtime";
import { DemoIn } from "@/lib/schemas";

const ALL: Entity[] = ["events", "tasks", "meals", "lists", "photos", "rewards", "household"];

async function broadcast(householdId: string, actorId: string) {
  for (const entity of ALL) await publish({ householdId, entity, actorId });
}

/** Clear demo data. */
export const DELETE = handle(async () => {
  const { householdId, user } = await requireHousehold();
  await clearDemo(db, householdId);
  await broadcast(householdId, user.id);
  return { ok: true };
});

/** Re-load demo data. */
export const POST = handle(async (req: Request) => {
  const { tzOffset } = DemoIn.parse(await req.json().catch(() => ({})));
  const { householdId, user } = await requireHousehold();
  if (!(await hasDemo(db, householdId))) {
    const partner = await db.user.findFirst({ where: { householdId, id: { not: user.id } } });
    await seedDemo(db, householdId, { me: user.id, partner: partner?.id ?? null }, tzOffset);
  }
  await broadcast(householdId, user.id);
  return { ok: true };
});
