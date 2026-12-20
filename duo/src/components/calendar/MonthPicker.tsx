"use client";

import { useRef, useState } from "react";
import { addDays, dayKey, monthLabel, sameDay, startOfWeek } from "@/lib/dates";
import { color } from "@/lib/colors";
import { IChevD, IChevL, IChevR } from "../Icons";

/**
 * Collapsed: a swipeable week strip. Expanded: a month grid. Both show up to
 * three colored dots per day (one per member color with events that day).
 */
export function MonthPicker({ anchor, onPick, dots }: { anchor: Date; onPick: (d: Date) => void; dots: Map<string, string[]> }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const today = new Date();
  const week = startOfWeek(anchor);
  const gridStart = startOfWeek(month);
  const days = open ? Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)) : Array.from({ length: 7 }, (_, i) => addDays(week, i));

  const shift = (dir: number) => {
    if (open) setMonth(new Date(month.getFullYear(), month.getMonth() + dir, 1));
    else onPick(addDays(anchor, dir * 7));
  };

  const x0 = useRef<number | null>(null);
  return (
    <div
      className="card mx-3 mt-3 overflow-hidden px-2 pb-2 pt-1"
      onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x0.current == null) return;
        const dx = e.changedTouches[0].clientX - x0.current;
        if (Math.abs(dx) > 50) shift(dx < 0 ? 1 : -1);
        x0.current = null;
      }}
    >
      <div className="flex items-center gap-1 px-1">
        <button
          onClick={() => {
            setMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
            setOpen((o) => !o);
          }}
          className="flex min-h-11 flex-1 items-center gap-1 text-left font-display text-lg font-semibold"
          aria-expanded={open}
        >
          {monthLabel(open ? month : anchor)}
          <IChevD className={`h-4 w-4 text-ink-faint transition ${open ? "rotate-180" : ""}`} />
        </button>
        {!sameDay(anchor, today) && (
          <button onClick={() => onPick(today)} className="h-9 rounded-full bg-brand-soft px-3 text-xs font-semibold text-brand-deep">Today</button>
        )}
        <button onClick={() => shift(-1)} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft" aria-label="Previous">
          <IChevL className="h-5 w-5" />
        </button>
        <button onClick={() => shift(1)} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft" aria-label="Next">
          <IChevR className="h-5 w-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {days.slice(0, 7).map((d) => (
          <span key={d.getDay()} className="pb-1 text-[11px] font-semibold uppercase text-ink-faint">
            {d.toLocaleDateString([], { weekday: "narrow" })}
          </span>
        ))}
        {days.map((d) => {
          const k = dayKey(d);
          const sel = sameDay(d, anchor);
          const isToday = sameDay(d, today);
          const out = open && d.getMonth() !== month.getMonth();
          return (
            <button
              key={k}
              onClick={() => {
                onPick(d);
                setOpen(false);
              }}
              className={`mx-auto flex h-12 w-11 flex-col items-center justify-center rounded-2xl transition ${sel ? "bg-sel text-on-sel" : isToday ? "bg-brand-soft text-brand-deep" : ""} ${out ? "opacity-35" : ""}`}
              aria-label={d.toDateString()}
              aria-current={sel ? "date" : undefined}
            >
              <span className="text-[15px] font-semibold tabular-nums">{d.getDate()}</span>
              <span className="mt-0.5 flex h-1.5 gap-0.5">
                {(dots.get(k) ?? []).slice(0, 3).map((c, i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: sel ? "white" : color(c).dot }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
