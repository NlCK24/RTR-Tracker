"use client";

import type { CalEvent, Meal, Task } from "@/lib/client/types";
import { addDays, dayKey, fmtRange, sameDay } from "@/lib/dates";
import { color } from "@/lib/colors";
import { useApp } from "../AppProvider";
import { AvatarStack } from "../Members";
import { IPin, IRepeat } from "../Icons";
import { allDayOn, timedOn } from "./Timeline";

/** Scrollable day-by-day list; also surfaces dinners and chores due. */
export function Agenda({ start, events, meals, tasks, days = 14 }: { start: Date; events: CalEvent[]; meals: Meal[]; tasks: Task[]; days?: number }) {
  const { colorFor, openCreate, visible } = useApp();
  const today = new Date();
  return (
    <div className="mx-3 mt-3 space-y-3">
      {Array.from({ length: days }, (_, i) => addDays(start, i)).map((d) => {
        const k = dayKey(d);
        const evs = events.filter((e) => allDayOn(e, d) || timedOn(e, d));
        const dinner = meals.find((m) => m.date === k && m.slot === "DINNER");
        const due = tasks.filter((t) => !t.completedAt && t.dueDate === k && visible(t.assigneeIds));
        const empty = !evs.length && !dinner && !due.length;
        const isToday = sameDay(d, today);
        return (
          <section key={k} className="card p-3">
            <header className="mb-2 flex items-baseline gap-2 px-1">
              <h3 className={`font-display text-lg font-semibold ${isToday ? "text-accent" : ""}`}>
                {isToday ? "Today" : sameDay(d, addDays(today, 1)) ? "Tomorrow" : d.toLocaleDateString([], { weekday: "long" })}
              </h3>
              <span className="text-sm text-ink-faint">{d.toLocaleDateString([], { month: "short", day: "numeric" })}</span>
              <button onClick={() => openCreate("event", { day: k })} className="ml-auto text-xs font-semibold text-brand-deep">+ Add</button>
            </header>
            {empty && <p className="px-1 pb-1 text-sm text-ink-faint">Nothing planned — enjoy it ☁️</p>}
            <ul className="space-y-1.5">
              {evs.map((e) => {
                const c = color(colorFor(e.assigneeIds, e.color));
                return (
                  <li key={e.id + (e.occurrence ?? "")}>
                    <button onClick={() => openCreate("event", { event: e })} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-canvas" style={{ background: c.bg }}>
                      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: c.dot }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold" style={{ color: c.text }}>{e.title}</span>
                        <span className="flex items-center gap-1 text-xs text-ink-soft">
                          {e.allDay ? "All day" : fmtRange(e.start, e.end)}
                          {e.rrule && <IRepeat className="h-3 w-3" />}
                          {e.location && (
                            <>
                              <IPin className="ml-1 h-3 w-3" />
                              <span className="truncate">{e.location}</span>
                            </>
                          )}
                        </span>
                      </span>
                      <AvatarStack ids={e.assigneeIds} size={20} />
                    </button>
                  </li>
                );
              })}
              {dinner && (
                <li>
                  <button onClick={() => openCreate("meal", { meal: dinner })} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm active:bg-canvas">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-peach-soft">🍽️</span>
                    <span className="truncate text-ink-soft">Dinner: <span className="font-medium text-ink">{dinner.title}</span></span>
                  </button>
                </li>
              )}
              {due.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-2 py-1.5 text-sm">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-butter-soft">{t.emoji ?? "✅"}</span>
                  <span className="truncate text-ink-soft">Chore: <span className="font-medium text-ink">{t.title}</span></span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
