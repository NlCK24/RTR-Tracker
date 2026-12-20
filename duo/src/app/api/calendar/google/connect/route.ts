import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handle, requireHousehold } from "@/lib/api";
import { google } from "@/lib/calendar/google";
import { token } from "@/lib/crypto";

/** Start OAuth. A random state is bound to an httpOnly cookie for CSRF protection. */
export const GET = handle(async () => {
  await requireHousehold();
  const state = token(16);
  (await cookies()).set("duo_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/api/calendar/google" });
  return NextResponse.redirect(google.authUrl(state));
});
