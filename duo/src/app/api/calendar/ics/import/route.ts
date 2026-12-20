import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { parseIcs } from "@/lib/calendar/ics";
import { publish } from "@/lib/realtime";

/**
 * Import an .ics file (multipart "file"). Events become editable local events
 * owned by the importer; re-importing the same file updates rather than duplicates
 * (matched by UID through externalId).
 */
export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file");
  if (file.size > 5 * 1024 * 1024) throw new HttpError(413, "File too large");
  let events;
  try {
    events = parseIcs(await file.text());
  } catch {
    throw new HttpError(400, "That doesn't look like a valid .ics file");
  }
  const shared = form.get("shared") === "true";
  let created = 0, updated = 0;
  // Skip events that originated in this household's own Duo export (UID "<id>@duo").
  const ownIds = new Set(
    (await db.event.findMany({ where: { householdId }, select: { id: true } })).map((e) => e.id),
  );
  let skipped = 0;
  for (const e of events.slice(0, 2000)) {
    const own = e.externalId.match(/^([^@]+)@duo(::|$)/);
    if (own && ownIds.has(own[1])) {
      skipped++;
      continue;
    }
    const existing = await db.event.findFirst({ where: { householdId, source: "ICS", externalId: e.externalId } });
    const data = { title: e.title, notes: e.notes, location: e.location, start: e.start, end: e.end, allDay: e.allDay };
    if (existing) {
      await db.event.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      await db.event.create({ data: { ...data, householdId, source: "ICS", externalId: e.externalId, assigneeIds: shared ? [] : [user.id], createdById: user.id } });
      created++;
    }
  }
  await publish({ householdId, entity: "events", actorId: user.id });
  return { created, updated, skipped };
});
