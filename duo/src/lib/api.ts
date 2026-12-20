import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodSchema } from "zod";
import { currentUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type Ctx = { user: { id: string; name: string; email: string; color: string }; householdId: string };

/** Resolve the signed-in user and their household, or throw 401/409. */
export async function requireHousehold(): Promise<Ctx> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  if (!user.householdId) throw new HttpError(409, "No household yet");
  return { user, householdId: user.householdId };
}

export async function parse<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  return schema.parse(body);
}

/** Wrap a route handler with uniform error -> JSON handling. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response | unknown>) {
  return async (...args: A): Promise<Response> => {
    try {
      const out = await fn(...args);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError)
        return NextResponse.json({ error: "Invalid input", issues: e.issues }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  };
}
