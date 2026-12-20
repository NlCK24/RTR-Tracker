import ICAL from "ical.js";
import type { NormalizedEvent } from "./types";

/** Parse an .ics file into normalized events (recurrences expanded for 1 year). */
export function parseIcs(text: string, horizonDays = 365): NormalizedEvent[] {
  const comp = new ICAL.Component(ICAL.parse(text));
  const out: NormalizedEvent[] = [];
  const until = ICAL.Time.fromJSDate(new Date(Date.now() + horizonDays * 864e5), true);
  const since = new Date(Date.now() - 90 * 864e5);

  for (const ve of comp.getAllSubcomponents("vevent")) {
    const ev = new ICAL.Event(ve);
    if (!ev.startDate) continue;
    const allDay = ev.startDate.isDate;
    const base = {
      title: ev.summary || "(untitled)",
      notes: ev.description || null,
      location: ev.location || null,
      allDay,
    };
    const toDate = (t: ICAL.Time) => (allDay ? new Date(`${t.toString().slice(0, 10)}T00:00:00Z`) : t.toJSDate());
    const durMs = ev.endDate ? ev.endDate.toJSDate().getTime() - ev.startDate.toJSDate().getTime() : allDay ? 864e5 : 36e5;

    if (ev.isRecurring()) {
      const it = ev.iterator();
      let next: ICAL.Time | null;
      let n = 0;
      while ((next = it.next()) && next.compare(until) < 0 && n++ < 500) {
        const s = toDate(next);
        if (s < since) continue;
        out.push({ ...base, externalId: `${ev.uid}::${next.toString()}`, start: s, end: new Date(s.getTime() + durMs) });
      }
    } else {
      const s = toDate(ev.startDate);
      out.push({ ...base, externalId: ev.uid || `${s.getTime()}-${base.title}`, start: s, end: new Date(s.getTime() + durMs) });
    }
  }
  return out;
}

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}
function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
function dateOnly(d: Date) {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}
/** RFC 5545 line folding at 75 octets. */
function fold(line: string) {
  const out: string[] = [];
  let s = line;
  while (Buffer.byteLength(s) > 75) {
    let i = 75;
    while (Buffer.byteLength(s.slice(0, i)) > 75) i--;
    out.push(s.slice(0, i));
    s = " " + s.slice(i);
  }
  out.push(s);
  return out.join("\r\n");
}

export type ExportableEvent = {
  id: string;
  title: string;
  notes?: string | null;
  location?: string | null;
  start: Date;
  end: Date;
  allDay: boolean;
  rrule?: string | null;
  updatedAt: Date;
};

export function toIcs(events: ExportableEvent[], calName = "Duo"): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Duo//Couples Organizer//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(calName)}`];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.id}@duo`, `DTSTAMP:${stamp(e.updatedAt)}`);
    if (e.allDay) lines.push(`DTSTART;VALUE=DATE:${dateOnly(e.start)}`, `DTEND;VALUE=DATE:${dateOnly(e.end)}`);
    else lines.push(`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`);
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.rrule) lines.push(e.rrule.startsWith("RRULE:") ? e.rrule : `RRULE:${e.rrule}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
