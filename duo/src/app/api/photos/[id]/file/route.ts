import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { demoSvg, storage } from "@/lib/storage";

/** Photos are private: served only to members of the owning household. */
export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { householdId } = await requireHousehold();
  const p = await db.photo.findFirst({ where: { id: (await params).id, householdId } });
  if (!p) throw new HttpError(404, "Not found");
  const headers = { "content-type": p.mimeType, "cache-control": "private, max-age=31536000, immutable" };
  if (p.storageKey.startsWith("demo:"))
    return new Response(demoSvg(Number(p.storageKey.slice(5)), (p.height ?? 0) > (p.width ?? 0)), { headers });
  const bytes = await storage.get(p.storageKey).catch(() => null);
  if (!bytes) throw new HttpError(404, "File missing");
  return new Response(new Uint8Array(bytes), { headers });
});
