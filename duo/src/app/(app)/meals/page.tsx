"use client";

import useSWR from "swr";
import { useRef, useState } from "react";
import type { Meal } from "@/lib/client/types";
import { useApp } from "@/components/AppProvider";
import { Avatar } from "@/components/Members";
import { ICart, IChevL, IChevR, IPlus } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import { addDays, dayKey, sameDay, startOfDay } from "@/lib/dates";

const SLOT_EMOJI = { BREAKFAST: "🥐", LUNCH: "🥗", DINNER: "🍽️" } as const;

export default function MealsPage() {
  const { openCreate, toast } = useApp();
  const [week, setWeek] = useState(() => startOfDay(new Date())); // rolling 7 days from today
  const [sending, setSending] = useState<string | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const key = `/api/meals?from=${dayKey(days[0])}&to=${dayKey(days[6])}`;
  const { data: meals = [], isLoading } = useSWR<Meal[]>(key);
  const today = new Date();

  async function toGrocery(ms: Meal[]) {
    const withIng = ms.filter((m) => m.ingredients.length);
    if (!withIng.length) return toast("No ingredients to send", "err");
    setSending(ms.length === 1 ? ms[0].id : "week");
    navigator.vibrate?.(10);
    try {
      let added = 0;
      for (const m of withIng) added += (await api<{ added: number }>(`/api/meals/${m.id}/to-grocery`, { method: "POST" })).added;
      toast(added ? `🛒 Added ${added} item${added === 1 ? "" : "s"} to groceries` : "Already on the list ✓");
      refresh("/api/lists");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSending(null);
    }
  }

  const x0 = useRef<number | null>(null);
  return (
    <div
      className="px-3 pt-3"
      onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x0.current == null) return;
        const dx = e.changedTouches[0].clientX - x0.current;
        if (Math.abs(dx) > 70) setWeek((w) => addDays(w, dx < 0 ? 7 : -7));
        x0.current = null;
      }}
    >
      <div className="mb-3 flex items-center gap-1">
        <button onClick={() => setWeek(addDays(week, -7))} className="grid h-11 w-11 place-items-center rounded-full text-ink-soft" aria-label="Previous week">
          <IChevL className="h-5 w-5" />
        </button>
        <div className="flex-1 text-center">
          <h2 className="font-display text-lg font-semibold">
            {days[0].toLocaleDateString([], { month: "short", day: "numeric" })} – {days[6].toLocaleDateString([], { month: "short", day: "numeric" })}
          </h2>
          {!sameDay(week, today) && (
            <button onClick={() => setWeek(startOfDay(today))} className="text-xs font-semibold text-brand-deep">Back to today</button>
          )}
        </div>
        <button onClick={() => setWeek(addDays(week, 7))} className="grid h-11 w-11 place-items-center rounded-full text-ink-soft" aria-label="Next week">
          <IChevR className="h-5 w-5" />
        </button>
      </div>

      <button onClick={() => toGrocery(meals)} disabled={sending === "week" || !meals.some((m) => m.ingredients.length)} className="btn-ghost mb-4 w-full">
        <ICart className="h-5 w-5" /> {sending === "week" ? "Sending…" : "Send these 7 days' ingredients to groceries"}
      </button>

      {isLoading && !meals.length ? (
        <div className="h-80 animate-pulse rounded-2xl bg-white/70" />
      ) : (
        <ul className="space-y-2.5">
          {days.map((d) => {
            const k = dayKey(d);
            const dm = meals.filter((m) => m.date === k);
            const isToday = sameDay(d, today);
            return (
              <li key={k} className={`card flex gap-3 p-3 ${isToday ? "ring-2 ring-brand/40" : ""}`}>
                <div className="w-11 shrink-0 pt-0.5 text-center">
                  <p className={`text-[11px] font-bold uppercase ${isToday ? "text-accent" : "text-ink-faint"}`}>{d.toLocaleDateString([], { weekday: "short" })}</p>
                  <p className="text-xl font-bold tabular-nums">{d.getDate()}</p>
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {dm.map((m) => (
                    <div key={m.id} className="rounded-xl bg-[#fdf6ee] p-2.5">
                      <button onClick={() => openCreate("meal", { meal: m })} className="flex w-full items-center gap-2 text-left">
                        <span>{SLOT_EMOJI[m.slot]}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{m.title}</span>
                        {m.cookId && <Avatar id={m.cookId} size={22} />}
                      </button>
                      {m.ingredients.length > 0 && (
                        <div className="mt-1.5 flex items-end gap-2">
                          <p className="line-clamp-2 flex-1 text-xs text-ink-soft">{m.ingredients.join(" · ")}</p>
                          <button
                            onClick={() => toGrocery([m])}
                            disabled={sending === m.id}
                            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-brand-deep ring-1 ring-brand/30 active:scale-95"
                            aria-label={`Send ${m.title} ingredients to grocery list`}
                          >
                            <ICart className="h-4 w-4" /> {sending === m.id ? "…" : "List"}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  <button onClick={() => openCreate("meal", { date: k })} className={`flex w-full items-center gap-1.5 rounded-xl text-sm font-medium text-ink-faint ${dm.length ? "min-h-8" : "min-h-11 border border-dashed border-line px-3"}`}>
                    <IPlus className="h-4 w-4" /> {dm.length ? "Add another" : "Plan dinner"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
