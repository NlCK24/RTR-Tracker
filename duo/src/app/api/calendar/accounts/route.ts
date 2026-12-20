import { db } from "@/lib/db";
import { handle, requireHousehold } from "@/lib/api";
import { googleConfigured } from "@/lib/calendar/google";

/** Connected calendars (never returns tokens). */
export const GET = handle(async () => {
  const { householdId } = await requireHousehold();
  const accounts = await db.calendarAccount.findMany({
    where: { householdId },
    select: { id: true, userId: true, provider: true, accountEmail: true, calendarId: true, lastSyncedAt: true, lastError: true, watchExpiresAt: true, _count: { select: { events: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { accounts, providers: { GOOGLE: googleConfigured(), APPLE: false, OUTLOOK: false, YAHOO: false } };
});
