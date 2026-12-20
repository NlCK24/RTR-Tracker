"use client";

import useSWR from "swr";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CalEvent, Meal, Task } from "@/lib/client/types";
import { addDays, dayKey, startOfDay, startOfWeek, utcDayKey } from "@/lib/dates";
import { useApp } from "../AppProvider";
import { MonthPicker } from "./MonthPicker";
import { Timeline } from "./Timeline";
import { Agenda } from "./Agenda";

type View = "agenda" | "day" | "3day";
const SPAN: Record<View, number> = { agenda: 7, day: 1, "3day": 3 };

export function CalendarView() {
  const { visible, colorFor, openCreate } = useApp();
  const params = useSearchParams();
  const router = useRouter();
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [view, setView] = useState<View>("3day");
  const [dir, setDir] = useState(0);

  useEffect(() => {
    const v = localStorage.getItem("duo:calView") as View | null;
    if (v && v in SPAN) setView(v);
  }, []);
  const pickView = (v: View) => {
    setView(v);
    localStorage.setItem("duo:calView", v);
  };

  // Fetch the visible month grid plus enough runway for agenda/3-day.
  const gridStart = startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const from = new Date(Math.min(gridStart.getTime(), anchor.getTime()));
  const to = new Date(Math.max(addDays(gridStart, 42).getTime(), addDays(anchor, 15).getTime()));
  const { data: events = [], isLoading } = useSWR<CalEvent[]>(`/api/events?from=${from.toISOString()}&to=${to.toISOString()}`);
  const { data: meals = [] } = useSWR<Meal[]>(view === "agenda" ? `/api/meals?from=${dayKey(anchor)}&to=${dayKey(addDays(anchor, 14))}` : null);
  const { data: tasks = [] } = useSWR<Task[]>(view === "agenda" ? "/api/tasks" : null);

  const shown = useMemo(() => events.filter((e) => visible(e.assigneeIds)), [events, visible]);

  const dots = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const e of shown) {
      const c = colorFor(e.assigneeIds, e.color);
      const keys: string[] = [];
      if (e.allDay) for (let k = utcDayKey(e.start), i = 0; k < utcDayKey(e.end) && i < 31; i++) {
        keys.push(k);
        k = utcDayKey(new Date(new Date(k + "T00:00:00Z").getTime() + 864e5));
      }
      else keys.push(dayKey(new Date(e.start)));
      for (const k of keys) {
        const arr = m.get(k) ?? [];
        if (!arr.includes(c)) arr.push(c);
        m.set(k, arr);
      }
    }
    return m;
  }, [shown, colorFor]);

  // Deep link from a push notification: /calendar?event=<id>
  const deepLinked = useRef(false);
  useEffect(() => {
    const id = params.get("event");
    if (!id || deepLinked.current || !events.length) return;
    const ev = events.find((e) => e.id === id);
    if (ev) {
      deepLinked.current = true;
      setAnchor(startOfDay(new Date(ev.start)));
      openCreate("event", { event: ev });
      router.replace("/calendar");
    }
  }, [params, events, openCreate, router]);

  const move = (n: number) => {
    setDir(Math.sign(n));
    setAnchor((a) => addDays(a, n));
  };

  // Horizontal swipe on the timeline moves by the view span.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? SPAN[view] : -SPAN[view]);
  };

  const days = Array.from({ length: view === "agenda" ? 1 : SPAN[view] }, (_, i) => addDays(anchor, i));

  return (
    <div>
      <MonthPicker
        anchor={anchor}
        dots={dots}
        onPick={(d) => {
          setDir(d > anchor ? 1 : d < anchor ? -1 : 0);
          setAnchor(startOfDay(d));
        }}
      />
      <div className="mx-3 mt-3 flex items-center gap-2">
        <div className="grid flex-1 grid-cols-3 rounded-full bg-paper p-1 shadow-[var(--shadow-card)]" role="tablist">
          {(
            [
              ["agenda", "Agenda"],
              ["day", "Day"],
              ["3day", "3 Day"],
            ] as const
          ).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => pickView(v)} className={`h-9 rounded-full text-sm font-semibold transition ${view === v ? "bg-sel text-on-sel" : "text-ink-soft"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {isLoading && !events.length ? (
        <div className="mx-3 mt-3 h-96 animate-pulse rounded-[var(--radius-card)] bg-paper/70" />
      ) : (
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {view === "agenda" ? (
            <Agenda start={anchor} events={shown} meals={meals} tasks={tasks} />
          ) : (
            <Timeline days={days} events={shown} dir={dir} />
          )}
        </div>
      )}
    </div>
  );
}
