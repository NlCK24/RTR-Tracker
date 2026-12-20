"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CalEvent } from "@/lib/client/types";
import { addDays, dayKey, sameDay, utcDayKey } from "@/lib/dates";
import { useApp } from "../AppProvider";
import { placeDay } from "./layout";
import { AllDayBanner, EventBlock } from "./EventBlock";

const HOUR = 56;

export function allDayOn(ev: CalEvent, d: Date) {
  const k = dayKey(d);
  return ev.allDay && utcDayKey(ev.start) <= k && k < utcDayKey(ev.end);
}
export function timedOn(ev: CalEvent, d: Date) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  const e = addDays(s, 1);
  return !ev.allDay && new Date(ev.start) < e && new Date(ev.end) > s;
}

export function Timeline({ days, events, dir }: { days: Date[]; events: CalEvent[]; dir: number }) {
  const { openCreate } = useApp();
  const [now, setNow] = useState(() => new Date());
  const scrolled = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const startHour = useMemo(() => {
    let h = 7;
    for (const d of days) for (const ev of events) if (timedOn(ev, d) && sameDay(new Date(ev.start), d)) h = Math.min(h, new Date(ev.start).getHours());
    return h;
  }, [days, events]);
  const hours = Array.from({ length: 24 - startHour }, (_, i) => startHour + i);

  // Scroll so "now" (or 8am) sits near the top on first render.
  useEffect(() => {
    if (scrolled.current) return;
    scrolled.current = true;
    const target = Math.max(0, (Math.max(now.getHours() - 1, 8) - startHour) * HOUR);
    if (target > 200) window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
  }, [now, startHour]);

  const today = new Date();
  const hasAllDay = days.some((d) => events.some((e) => allDayOn(e, d)));
  const anim = dir > 0 ? "slide-next" : dir < 0 ? "slide-prev" : "";

  return (
    <div key={dayKey(days[0])} className={`mx-3 mt-3 ${anim}`}>
      <div className="card overflow-hidden">
        {/* Day headers */}
        <div className="grid border-b border-line" style={{ gridTemplateColumns: `40px repeat(${days.length}, 1fr)` }}>
          <div />
          {days.map((d) => {
            const isToday = sameDay(d, today);
            return (
              <div key={dayKey(d)} className="flex items-baseline justify-center gap-1.5 border-l border-line py-2 first:border-l-0">
                <span className={`text-xs font-semibold uppercase ${isToday ? "text-accent" : "text-ink-soft"}`}>{d.toLocaleDateString([], { weekday: "short" })}</span>
                <span className={`grid h-7 min-w-7 place-items-center rounded-full px-1 text-sm font-bold tabular-nums ${isToday ? "bg-accent text-white" : ""}`}>{d.getDate()}</span>
              </div>
            );
          })}
        </div>
        {hasAllDay && (
          <div className="grid border-b border-line bg-canvas/50" style={{ gridTemplateColumns: `40px repeat(${days.length}, 1fr)` }}>
            <div className="py-1.5 pr-1 text-right text-[10px] font-medium text-ink-faint">all-day</div>
            {days.map((d) => (
              <div key={dayKey(d)} className="space-y-1 border-l border-line p-1">
                {events.filter((e) => allDayOn(e, d)).map((e) => (
                  <AllDayBanner key={e.id + (e.occurrence ?? "")} ev={e} />
                ))}
              </div>
            ))}
          </div>
        )}
        {/* Hour grid */}
        <div className="relative grid" style={{ gridTemplateColumns: `40px repeat(${days.length}, 1fr)` }}>
          <div>
            {hours.map((h) => (
              <div key={h} className="relative text-right text-[10px] font-medium text-ink-faint" style={{ height: HOUR }}>
                <span className="absolute -top-1.5 right-1.5">{h === startHour ? "" : new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" })}</span>
              </div>
            ))}
          </div>
          {days.map((d) => {
            const dayStart = new Date(d);
            dayStart.setHours(0, 0, 0, 0);
            const placed = placeDay(events.filter((e) => timedOn(e, d)), dayStart, HOUR, startHour);
            const isToday = sameDay(d, today);
            const nowTop = ((now.getHours() * 60 + now.getMinutes() - startHour * 60) / 60) * HOUR;
            return (
              <div
                key={dayKey(d)}
                className="relative border-l border-line"
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                  const hour = Math.floor((e.clientY - rect.top) / HOUR) + startHour;
                  openCreate("event", { day: dayKey(d), hour: Math.min(23, hour) });
                }}
              >
                {hours.map((h) => (
                  <div key={h} className="border-t border-line/70 first:border-t-0" style={{ height: HOUR }} />
                ))}
                {placed.map((p) => (
                  <EventBlock
                    key={p.ev.id + (p.ev.occurrence ?? "")}
                    ev={p.ev}
                    compact={p.height < 40 || days.length > 1 && p.width < 1}
                    style={{ top: p.top + 1, height: p.height, left: `calc(${p.left * 100}% + 2px)`, width: `calc(${p.width * 100}% - 4px)` }}
                  />
                ))}
                {isToday && nowTop > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: nowTop }}>
                    <div className="relative h-0.5 bg-accent">
                      <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-accent" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
