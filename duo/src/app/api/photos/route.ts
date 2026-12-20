import { db } from "@/lib/db";
import { handle, HttpError, requireHousehold } from "@/lib/api";
import { storage } from "@/lib/storage";
import { publish } from "@/lib/realtime";
import { pushToPartners } from "@/lib/push";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
const MAX = 8 * 1024 * 1024;

export const GET = handle(async (req: Request) => {
  const { householdId } = await requireHousehold();
  const cursor = new URL(req.url).searchParams.get("cursor");
  const rows = await db.photo.findMany({
    where: { householdId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 31,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  return { photos: rows.slice(0, 30), nextCursor: rows.length > 30 ? rows[29].id : null };
});

/** multipart/form-data: file, caption?, takenOn?, isMilestone?, width?, height? */
export const POST = handle(async (req: Request) => {
  const { householdId, user } = await requireHousehold();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file");
  const ext = TYPES[file.type];
  if (!ext) throw new HttpError(415, "Use a JPEG, PNG, WebP or GIF image");
  if (file.size > MAX) throw new HttpError(413, "Image is too large (8 MB max)");
  const key = await storage.put(Buffer.from(await file.arrayBuffer()), ext);
  const num = (k: string) => (form.get(k) ? Number(form.get(k)) || null : null);
  const takenOn = String(form.get("takenOn") || "");
  const photo = await db.photo.create({
    data: {
      householdId,
      uploaderId: user.id,
      storageKey: key,
      mimeType: file.type,
      caption: String(form.get("caption") || "").slice(0, 300) || null,
      takenOn: /^\d{4}-\d{2}-\d{2}$/.test(takenOn) ? takenOn : null,
      isMilestone: form.get("isMilestone") === "true",
      width: num("width"),
      height: num("height"),
    },
  });
  await publish({ householdId, entity: "photos", actorId: user.id, id: photo.id });
  await pushToPartners(householdId, user.id, { title: `📸 ${user.name} added a memory`, body: photo.caption ?? undefined, url: "/more/photos" });
  return photo;
});
