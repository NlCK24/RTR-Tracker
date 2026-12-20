import { db } from "@/lib/db";
import { handle, requireHousehold } from "@/lib/api";
import { toIcs } from "@/lib/calendar/ics";

/** Download the household's own (local) events as .ics. ?who=<userId> to filter. */
export const GET = handle(async (req: Request) => {
  const { householdId } = await requireHousehold();
  const who = new URL(req.url).searchParams.get("who");
  const [hh, events] = await Promise.all([
    db.household.findUnique({ where: { id: householdId } }),
    db.event.findMany({
      where: { householdId, source: { not: "GOOGLE" }, ...(who ? { OR: [{ assigneeIds: { has: who } }, { assigneeIds: { isEmpty: true } }] } : {}) },
      orderBy: { start: "asc" },
    }),
  ]);
  return new Response(toIcs(events, hh?.name ?? "Duo"), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="duo-calendar.ics"` },
  });
});
