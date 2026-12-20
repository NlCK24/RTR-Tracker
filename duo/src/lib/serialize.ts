import "server-only";
import { RRule } from "rrule";
import type { Event } from "@prisma/client";

export type EventDTO = Event & { occurrence?: string; editable: boolean };

/** Expand local recurring events into concrete occurrences inside [from, to). */
export function expandEvents(events: Event[], from: Date, to: Date): EventDTO[] {
  const out: EventDTO[] = [];
  for (const e of events) {
    const editable = e.source !== "GOOGLE";
    if (!e.rrule) {
      out.push({ ...e, editable });
      continue;
    }
    try {
      const rule = new RRule({ ...RRule.parseString(e.rrule.replace(/^RRULE:/, "")), dtstart: e.start });
      const dur = e.end.getTime() - e.start.getTime();
      for (const s of rule.between(new Date(from.getTime() - dur), to, true).slice(0, 400)) {
        out.push({ ...e, start: s, end: new Date(s.getTime() + dur), occurrence: s.toISOString(), editable });
      }
    } catch {
      out.push({ ...e, editable });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}
