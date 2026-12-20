import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireHousehold } from "@/lib/api";
import { google } from "@/lib/calendar/google";
import { syncAccount } from "@/lib/calendar/sync";
import { encrypt } from "@/lib/crypto";

/** OAuth redirect target. Tokens are encrypted and stay server-side. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/more/sync?${q}`, process.env.APP_URL || url.origin));
  try {
    const { user, householdId } = await requireHousehold();
    const jar = await cookies();
    const expected = jar.get("duo_oauth_state")?.value;
    jar.delete({ name: "duo_oauth_state", path: "/api/calendar/google" });
    if (url.searchParams.get("error")) return back(`error=${encodeURIComponent(url.searchParams.get("error")!)}`);
    const code = url.searchParams.get("code");
    if (!code || !expected || url.searchParams.get("state") !== expected) return back("error=state_mismatch");

    const t = await google.exchangeCode(code);
    const data = {
      accountEmail: t.email,
      accessTokenEnc: encrypt(t.accessToken),
      ...(t.refreshToken ? { refreshTokenEnc: encrypt(t.refreshToken) } : {}),
      tokenExpiresAt: t.expiresAt,
      lastError: null,
    };
    const acc = await db.calendarAccount.upsert({
      where: { userId_provider_calendarId: { userId: user.id, provider: "GOOGLE", calendarId: "primary" } },
      update: data,
      create: { ...data, householdId, userId: user.id, provider: "GOOGLE", calendarId: "primary" },
    });
    await syncAccount(acc.id);
    try {
      const w = await google.watch?.(acc);
      if (w) await db.calendarAccount.update({ where: { id: acc.id }, data: { watchChannelId: w.channelId, watchResourceId: w.resourceId, watchToken: w.token, watchExpiresAt: w.expiresAt } });
    } catch (e) {
      console.warn("[google] watch not registered", e);
    }
    return back("connected=google");
  } catch (e) {
    console.error("[google] callback failed", e);
    return back(`error=${encodeURIComponent(e instanceof Error ? e.message : "failed")}`);
  }
}
