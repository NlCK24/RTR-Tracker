import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { LoginIn } from "@/lib/schemas";
import { clientIp, rateLimited } from "@/lib/ratelimit";

export const POST = handle(async (req: Request) => {
  const { email, password } = await parse(req, LoginIn);
  if (rateLimited(`login:${clientIp(req)}`, 20, 15 * 60_000) || rateLimited(`login:${email}`, 8, 15 * 60_000))
    throw new HttpError(429, "Too many attempts. Try again in a few minutes.");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new HttpError(401, "Wrong email or password.");
  await createSession(user.id);
  return { ok: true, hasHousehold: Boolean(user.householdId) };
});
