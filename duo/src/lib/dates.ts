// Small, dependency-free date helpers. "Day keys" are local YYYY-MM-DD strings.

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

export function startOfWeek(d: Date, weekStartsOn = 1): Date {
  const r = startOfDay(d);
  const diff = (r.getDay() - weekStartsOn + 7) % 7;
  return addDays(r, -diff);
}

export function sameDay(a: Date, b: Date) {
  return dayKey(a) === dayKey(b);
}

/** All-day events are stored as UTC midnights; convert to a local day key. */
export function utcDayKey(d: Date | string): string {
  return new Date(d).toISOString().slice(0, 10);
}

export function utcMidnight(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

export function fmtTime(d: Date | string) {
  return new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function fmtRange(a: Date | string, b: Date | string) {
  return `${fmtTime(a)} – ${fmtTime(b)}`;
}

export function weekdayShort(d: Date) {
  return d.toLocaleDateString([], { weekday: "short" });
}

export function monthLabel(d: Date) {
  return d.toLocaleDateString([], { month: "long", year: "numeric" });
}

/** Advance a YYYY-MM-DD key by a recurrence. */
export function nextOccurrence(key: string, rec: "DAILY" | "WEEKLY" | "MONTHLY"): string {
  const d = fromDayKey(key);
  if (rec === "DAILY") return dayKey(addDays(d, 1));
  if (rec === "WEEKLY") return dayKey(addDays(d, 7));
  const m = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const last = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  m.setDate(Math.min(d.getDate(), last));
  return dayKey(m);
}
