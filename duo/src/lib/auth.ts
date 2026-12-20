import "server-only";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { sha256, token } from "./crypto";

const COOKIE = "duo_session";
const TTL_DAYS = 90; // long-lived: this is a personal phone app

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 11);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: string) {
  const raw = token();
  const expiresAt = new Date(Date.now() + TTL_DAYS * 864e5);
  await db.session.create({ data: { id: sha256(raw), userId, expiresAt } });
  (await cookies()).set(COOKIE, raw, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (raw) await db.session.deleteMany({ where: { id: sha256(raw) } });
  jar.delete(COOKIE);
}

export async function currentUser() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const s = await db.session.findUnique({ where: { id: sha256(raw) }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  return s.user;
}

export const SESSION_COOKIE = COOKIE;
