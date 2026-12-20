import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { createSession, hashPassword } from "@/lib/auth";
import { SignupIn } from "@/lib/schemas";
import { clientIp, rateLimited } from "@/lib/ratelimit";

export const POST = handle(async (req: Request) => {
  if (rateLimited(`signup:${clientIp(req)}`, 5, 60 * 60_000)) throw new HttpError(429, "Too many sign-ups from here. Try again later.");
  const { name, email, password } = await parse(req, SignupIn);
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "That email already has an account.");
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createSession(user.id);
  return { ok: true };
});
