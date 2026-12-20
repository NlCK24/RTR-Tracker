// Exercises lib/calendar/sync.ts against a mocked Google Calendar API.
// Run: npx tsx --conditions=react-server scripts/test-google-sync.ts
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { encrypt } from "../src/lib/crypto";
import { syncAccount } from "../src/lib/calendar/sync";

process.env.GOOGLE_CLIENT_ID ||= "test";
process.env.GOOGLE_CLIENT_SECRET ||= "test";
process.env.APP_URL ||= "http://localhost:3000";

let step = 0;
const calls: string[] = [];
globalThis.fetch = (async (url: string) => {
  calls.push(String(url));
  const u = new URL(String(url));
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  if (step === 0) return json({ items: [
    { id: "g1", status: "confirmed", summary: "Standup", start: { dateTime: "2026-12-21T14:00:00Z" }, end: { dateTime: "2026-12-21T14:30:00Z" } },
    { id: "g2", status: "confirmed", summary: "Vacation", start: { date: "2026-12-24" }, end: { date: "2026-12-27" } },
  ], nextSyncToken: "tok1" });
  if (step === 1) {
    assert.equal(u.searchParams.get("syncToken"), "tok1", "incremental sync must send the sync token");
    return json({ items: [{ id: "g1", status: "cancelled" }, { id: "g3", status: "confirmed", summary: "Lunch", start: { dateTime: "2026-12-22T17:00:00Z" }, end: { dateTime: "2026-12-22T18:00:00Z" } }], nextSyncToken: "tok2" });
  }
  // step 2: token expired -> 410, then full relist
  if (u.searchParams.get("syncToken")) return json({ error: { message: "gone" } }, 410);
  return json({ items: [{ id: "g3", status: "confirmed", summary: "Lunch (moved)", start: { dateTime: "2026-12-22T18:00:00Z" }, end: { dateTime: "2026-12-22T19:00:00Z" } }], nextSyncToken: "tok3" });
}) as typeof fetch;

async function main() {
  const user = await db.user.findUniqueOrThrow({ where: { email: "alex@demo.duo" } });
  await db.calendarAccount.deleteMany({ where: { userId: user.id } });
  const acc = await db.calendarAccount.create({
    data: { householdId: user.householdId!, userId: user.id, provider: "GOOGLE", accessTokenEnc: encrypt("at"), refreshTokenEnc: encrypt("rt"), tokenExpiresAt: new Date(Date.now() + 36e5) },
  });
  const titles = async () => (await db.event.findMany({ where: { accountId: acc.id }, orderBy: { title: "asc" } })).map((e) => `${e.title}${e.allDay ? " (all-day)" : ""}`);

  await syncAccount(acc.id);
  assert.deepEqual(await titles(), ["Standup", "Vacation (all-day)"]);
  step = 1;
  await syncAccount(acc.id);
  assert.deepEqual(await titles(), ["Lunch", "Vacation (all-day)"]);
  step = 2;
  await syncAccount(acc.id);
  assert.deepEqual(await titles(), ["Lunch (moved)"], "full resync after 410 must drop events no longer present");
  const after = await db.calendarAccount.findUniqueOrThrow({ where: { id: acc.id } });
  assert.equal(after.syncToken, "tok3");
  const ev = await db.event.findFirstOrThrow({ where: { accountId: acc.id } });
  assert.deepEqual(ev.assigneeIds, [user.id], "synced events belong to the account owner");
  await db.calendarAccount.delete({ where: { id: acc.id } });
  console.log(`✓ google sync: initial, incremental, cancel, 410 recovery (${calls.length} API calls)`);
}
main().finally(() => db.$disconnect());
