import type { CalEvent } from "@/lib/client/types";

export type Placed = { ev: CalEvent; top: number; height: number; left: number; width: number };

/** Column-pack overlapping events within a single day (minutes from midnight). */
export function placeDay(events: CalEvent[], dayStart: Date, hourPx: number, startHour: number): Placed[] {
  const dayMs = dayStart.getTime();
  const items = events
    .map((ev) => {
      const s = Math.max(0, (new Date(ev.start).getTime() - dayMs) / 60_000);
      const e = Math.min(24 * 60, (new Date(ev.end).getTime() - dayMs) / 60_000);
      return { ev, s, e: Math.max(e, s + 20) };
    })
    .sort((a, b) => a.s - b.s || b.e - a.e);

  const out: Placed[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols: number[] = []; // end minute per column
    const colOf = new Map<(typeof items)[number], number>();
    for (const it of cluster) {
      let c = cols.findIndex((end) => end <= it.s);
      if (c === -1) c = cols.push(0) - 1;
      cols[c] = it.e;
      colOf.set(it, c);
    }
    for (const it of cluster) {
      const c = colOf.get(it)!;
      out.push({
        ev: it.ev,
        top: ((it.s - startHour * 60) / 60) * hourPx,
        height: Math.max(22, ((it.e - it.s) / 60) * hourPx - 2),
        left: c / cols.length,
        width: 1 / cols.length,
      });
    }
    cluster = [];
  };
  for (const it of items) {
    if (cluster.length && it.s >= clusterEnd) flush();
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  if (cluster.length) flush();
  return out;
}
