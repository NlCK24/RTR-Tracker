import { NextResponse } from "next/server";
import { vapidKeys } from "@/lib/push";

export const dynamic = "force-dynamic";

/** The VAPID public key the phone subscribes with (generated on first boot if not set). */
export async function GET() {
  const { publicKey } = await vapidKeys();
  return NextResponse.json({ key: publicKey }, { headers: { "cache-control": "no-store" } });
}
