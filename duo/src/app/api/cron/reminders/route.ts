import { handle, HttpError } from "@/lib/api";
import { runReminders } from "@/lib/reminders";

/**
 * Optional external trigger. On a long-running host (Railway) the built-in
 * scheduler in src/instrumentation.ts already runs this every minute; use this
 * endpoint only on hosts without one:
 *   curl -X POST -H "authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/reminders
 */
export const POST = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
  return runReminders();
});
