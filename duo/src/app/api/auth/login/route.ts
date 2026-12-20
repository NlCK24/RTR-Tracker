import { db } from "@/lib/db";
import { handle, HttpError, parse } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { LoginIn } from "@/lib/schemas";

export const POST = handle(async (req: Request) => {
  const { email, password } = await parse(req, LoginIn);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new HttpError(401, "Wrong email or password.");
  await createSession(user.id);
  return { ok: true, hasHousehold: Boolean(user.householdId) };
});
