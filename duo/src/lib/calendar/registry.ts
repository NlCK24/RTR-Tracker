import "server-only";
import type { CalendarProvider } from "@prisma/client";
import type { CalendarAdapter } from "./types";
import { google } from "./google";

// Add `apple` (CalDAV), `outlook` (Graph), `yahoo` (CalDAV) adapters here.
const adapters: Partial<Record<CalendarProvider, CalendarAdapter>> = { GOOGLE: google };

export function adapterFor(p: CalendarProvider): CalendarAdapter {
  const a = adapters[p];
  if (!a) throw new Error(`No adapter for ${p} yet`);
  return a;
}
