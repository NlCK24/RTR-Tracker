import { db } from "@/lib/db";
import { handle, parse, requireHousehold } from "@/lib/api";
import { RewardIn } from "@/lib/schemas";
import { publish } from "@/lib/realtime";

/** Rewards catalog + each member's points balance + recent activity. */
export const GET = handle(async () => {
  const { householdId } = await requireHousehold();
  const members = await db.user.findMany({ where: { householdId }, select: { id: true } });
  const ids = members.map((m) => m.id);
  const [rewards, earned, spent, recent] = await Promise.all([
    db.reward.findMany({ where: { householdId }, orderBy: { cost: "asc" } }),
    db.taskCompletion.groupBy({ by: ["userId"], where: { userId: { in: ids }, task: { householdId } }, _sum: { points: true } }),
    db.rewardRedemption.groupBy({ by: ["userId"], where: { userId: { in: ids }, reward: { householdId } }, _sum: { cost: true } }),
    db.rewardRedemption.findMany({ where: { reward: { householdId } }, orderBy: { createdAt: "desc" }, take: 10, include: { reward: true } }),
  ]);
  const balances = Object.fromEntries(
    ids.map((id) => {
      const e = earned.find((x) => x.userId === id)?._sum.points ?? 0;
      const s = spent.find((x) => x.userId === id)?._sum.cost ?? 0;
      return [id, { earned: e, spent: s, balance: e - s }];
    }),
  );
  return {
    rewards,
    balances,
    recent: recent.map((r) => ({ id: r.id, userId: r.userId, title: r.reward.title, emoji: r.reward.emoji, cost: r.cost, createdAt: r.createdAt })),
  };
});

export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const r = await db.reward.create({ data: { ...(await parse(req, RewardIn)), householdId } });
  await publish({ householdId, entity: "rewards", actorId: user.id });
  return r;
});
