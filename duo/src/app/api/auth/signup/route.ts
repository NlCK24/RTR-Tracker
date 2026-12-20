import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { createSession, hashPassword } from "@/lib/auth";
import { SignupIn } from "@/lib/schemas";

export const POST = handle(async (req: Request) => {
  const { name, email, password } = await parse(req, SignupIn);
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "That email already has an account.");
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createSession(user.id);
  return { ok: true };
});
