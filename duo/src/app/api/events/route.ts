import { db } from "@/lib/db";
import { handle, HttpError, parse, requireHousehold } from "@/lib/api";
import { EventIn } from "@/lib/schemas";
import { expandEvents } from "@/lib/serialize";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";
import { fmtTime } from "@/lib/dates";

export const GET = handle(async (req: Request) => {
  const { householdId } = await requireHousehold();
  const url = new URL(req.url);
  const from = new Date(url.searchParams.get("from") || Date.now() - 7 * 864e5);
  const to = new Date(url.searchParams.get("to") || Date.now() + 30 * 864e5);
  if (isNaN(+from) || isNaN(+to) || to.getTime() - from.getTime() > 400 * 864e5) throw new HttpError(400, "Bad range");
  const rows = await db.event.findMany({
    where: {
      householdId,
      OR: [{ rrule: null, start: { lt: to }, end: { gt: from } }, { rrule: { not: null }, start: { lt: to } }],
    },
    orderBy: { start: "asc" },
  });
  return expandEvents(rows, from, to).map(({ reminderSentAt: _r, ...e }) => e);
});

export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const body = await parse(req, EventIn);
  if (body.end < body.start) throw new HttpError(400, "End must be after start");
  const ev = await db.event.create({ data: { ...body, householdId, createdById: user.id } });
  await publish({ householdId, entity: "events", actorId: user.id, id: ev.id });
  const when = ev.allDay ? ev.start.toISOString().slice(0, 10) : `${ev.start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} ${fmtTime(ev.start)}`;
  await pushToPartners(householdId, user.id, { title: `📅 ${user.name} added “${ev.title}”`, body: when, url: `/calendar?event=${ev.id}`, tag: `event-${ev.id}` });
  return ev;
});
