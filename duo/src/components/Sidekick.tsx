"use client";

import useSWR from "swr";
import { useMemo, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { useApp } from "./AppProvider";
import { parseIntent, type Intent } from "@/lib/sidekick";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import type { CalEvent, List, Meal, Task } from "@/lib/client/types";
import { addDays, dayKey, fmtTime, startOfDay, utcMidnight } from "@/lib/dates";
import { ISparkle } from "./Icons";

const EXAMPLES = ["Dinner with Diane Friday 7pm", "Tacos for dinner Tuesday", "Buy oat milk, eggs and coffee", "Remind me to book flights by Sunday", "We need to clean the garage Saturday"];

function describe(i: Intent, partner?: string) {
  const w = (x: "me" | "partner" | "both") => (x === "both" ? "both of you" : x === "partner" ? partner ?? "partner" : "you");
  switch (i.kind) {
    case "event":
      return `📅 Event “${i.title}” · ${new Date(i.start!).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}${i.allDay ? " (all day)" : ` ${fmtTime(i.start!)}`} · for ${w(i.who)}`;
    case "task":
      return `✅ Task “${i.title}”${i.dueDate ? ` · due ${i.dueDate}` : ""} · for ${w(i.who)}`;
    case "meal":
      return `🍽️ Dinner “${i.title}” on ${i.date}`;
    case "item":
      return `🛒 Add ${i.items.join(", ")} to ${i.listHint ?? "a list"}`;
  }
}

export function Sidekick({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, partner, toast, openCreate } = useApp();
  const [text, setText] = useState("");
  const intent = useMemo(() => parseIntent(text, { partnerName: partner?.name }), [text, partner?.name]);

  const today = startOfDay(new Date());
  const range = `from=${today.toISOString()}&to=${addDays(today, 1).toISOString()}`;
  const { data: events } = useSWR<CalEvent[]>(open ? `/api/events?${range}` : null);
  const { data: tasks } = useSWR<Task[]>(open ? "/api/tasks" : null);
  const { data: meals } = useSWR<Meal[]>(open ? `/api/meals?from=${dayKey(today)}&to=${dayKey(today)}` : null);
  const { data: lists } = useSWR<List[]>(open ? "/api/lists" : null);

  const dueToday = tasks?.filter((t) => !t.completedAt && t.dueDate && t.dueDate <= dayKey(today)) ?? [];
  const next = events?.find((e) => !e.allDay && new Date(e.end) > new Date());
  const dinner = meals?.find((m) => m.slot === "DINNER");
  const grocery = lists?.find((l) => l.kind === "GROCERY");

  const ids = (w: "me" | "partner" | "both") => (w === "both" ? [] : w === "partner" && partner ? [partner.id] : [me.user.id]);

  async function go() {
    if (!intent) return;
    try {
      if (intent.kind === "event") {
        const start = intent.allDay ? utcMidnight(dayKey(new Date(intent.start!))) : new Date(intent.start!);
        const end = intent.allDay ? new Date(start.getTime() + 864e5) : new Date(intent.end!);
        await api("/api/events", { method: "POST", json: { title: intent.title, start, end, allDay: intent.allDay, assigneeIds: ids(intent.who) } });
        refresh("/api/events");
      } else if (intent.kind === "task") {
        await api("/api/tasks", { method: "POST", json: { title: intent.title, dueDate: intent.dueDate ?? null, assigneeIds: ids(intent.who), points: 1 } });
        refresh("/api/tasks");
      } else if (intent.kind === "meal") {
        await api("/api/meals", { method: "POST", json: { title: intent.title, date: intent.date } });
        refresh("/api/meals");
      } else {
        const hint = intent.listHint ?? "grocer";
        const list = lists?.find((l) => l.name.toLowerCase().includes(hint) || (hint.startsWith("grocer") && l.kind === "GROCERY")) ?? grocery ?? lists?.[0];
        if (!list) return toast("Create a list first", "err");
        await Promise.all(intent.items.map((t) => api(`/api/lists/${list.id}/items`, { method: "POST", json: { text: t } })));
        refresh("/api/lists");
      }
      toast("Done ✨");
      setText("");
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  function edit() {
    if (!intent) return;
    onClose();
    if (intent.kind === "event") openCreate("event", { title: intent.title, start: intent.start, end: intent.end, allDay: intent.allDay });
    else if (intent.kind === "task") openCreate("task", { title: intent.title, dueDate: intent.dueDate });
    else if (intent.kind === "meal") openCreate("meal", { title: intent.title, date: intent.date });
    else openCreate("item", { text: intent.items.join(", ") });
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={<span className="flex items-center gap-2"><ISparkle className="h-5 w-5 text-brand-deep" /> Sidekick</span>}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          <Glance label="Up next" value={next ? next.title : "Nothing else today"} sub={next ? fmtTime(next.start) : undefined} />
          <Glance label="Tonight" value={dinner?.title ?? "No dinner planned"} />
          <Glance label="Chores due" value={dueToday.length ? `${dueToday.length} to do` : "All clear 🎉"} sub={dueToday.slice(0, 2).map((t) => t.title).join(", ")} />
          <Glance label="Groceries" value={grocery ? `${grocery.items.filter((i) => !i.checked).length} items` : "—"} />
        </div>
        <div>
          <span className="label">Quick add — just type it</span>
          <textarea className="field min-h-20" placeholder="“Date night Friday 8pm”" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), go())} />
          {intent && text.trim() && (
            <div className="mt-2 animate-rise rounded-xl bg-brand-soft/60 p-3 text-sm">
              <p className="font-medium">{describe(intent, partner?.name)}</p>
              <div className="mt-2 flex gap-2">
                <button onClick={go} className="btn-primary min-h-10 flex-1">Add it</button>
                <button onClick={edit} className="btn-ghost min-h-10">Edit first</button>
              </div>
            </div>
          )}
        </div>
        {!text && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <button key={e} onClick={() => setText(e)} className="rounded-full bg-canvas px-3 py-1.5 text-xs text-ink-soft">{e}</button>
            ))}
          </div>
        )}
        <p className="text-xs text-ink-faint">Sidekick understands dates on your phone — nothing you type is sent anywhere until you tap Add.</p>
      </div>
    </BottomSheet>
  );
}

function Glance({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-canvas p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{label}</p>
      <p className="mt-0.5 line-clamp-2 text-sm font-semibold">{value}</p>
      {sub && <p className="truncate text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}
