import { db } from "@/lib/db";
import { syncAccount } from "@/lib/calendar/sync";
import { timingSafeEqual } from "crypto";

/**
 * Google push notifications (events.watch). Google sends only headers; we
 * verify the channel id + our secret channel token, then pull changes.
 */
export async function POST(req: Request) {
  const channelId = req.headers.get("x-goog-channel-id");
  const tok = req.headers.get("x-goog-channel-token") ?? "";
  const state = req.headers.get("x-goog-resource-state");
  if (!channelId) return new Response(null, { status: 400 });
  const acc = await db.calendarAccount.findUnique({ where: { watchChannelId: channelId } });
  if (!acc?.watchToken) return new Response(null, { status: 404 });
  const a = Buffer.from(acc.watchToken);
  const b = Buffer.from(tok);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response(null, { status: 403 });
  if (state !== "sync") syncAccount(acc.id).catch((e) => console.warn("[google] webhook sync failed", e));
  return new Response(null, { status: 200 });
}
