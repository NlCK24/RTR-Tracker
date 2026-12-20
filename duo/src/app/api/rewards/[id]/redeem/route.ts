import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";

export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { householdId, user } = await requireHousehold();
  const reward = await db.reward.findFirst({ where: { id: (await params).id, householdId } });
  if (!reward) throw new HttpError(404, "Reward not found");
  await db.$transaction(async (tx) => {
    // Serialize redemptions per user so two taps can't overspend.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
    const [e, s] = await Promise.all([
      tx.taskCompletion.aggregate({ where: { userId: user.id }, _sum: { points: true } }),
      tx.rewardRedemption.aggregate({ where: { userId: user.id }, _sum: { cost: true } }),
    ]);
    if ((e._sum.points ?? 0) - (s._sum.cost ?? 0) < reward.cost) throw new HttpError(400, "Not enough stars yet ⭐");
    await tx.rewardRedemption.create({ data: { rewardId: reward.id, userId: user.id, cost: reward.cost } });
  });
  await publish({ householdId, entity: "rewards", actorId: user.id });
  await pushToPartners(householdId, user.id, { title: `${reward.emoji} ${user.name} redeemed a reward`, body: reward.title, url: "/more/rewards" });
  return { ok: true };
});
