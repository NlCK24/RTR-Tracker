"use client";

import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import type { RewardsData, Task } from "@/lib/client/types";
import { useApp } from "@/components/AppProvider";
import { AvatarStack } from "@/components/Members";
import { IRepeat, IStar, IChevR } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { optimistic, refresh } from "@/lib/client/mutate";
import { addDays, dayKey, fromDayKey, nextOccurrence } from "@/lib/dates";

const REC: Record<Task["recurrence"], string> = { NONE: "", DAILY: "Daily", WEEKLY: "Weekly", MONTHLY: "Monthly" };

function dueLabel(k: string | null) {
  if (!k) return null;
  const today = dayKey(new Date());
  if (k < today) return { text: "Overdue", cls: "text-accent" };
  if (k === today) return { text: "Today", cls: "text-brand-deep" };
  if (k === dayKey(addDays(new Date(), 1))) return { text: "Tomorrow", cls: "text-ink-soft" };
  return { text: fromDayKey(k).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }), cls: "text-ink-soft" };
}

function Burst() {
  return (
    <span className="pointer-events-none absolute inset-0">
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <span
            key={i}
            className="animate-burst absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
            style={{ background: ["#3fb8a3", "#e3b93b", "#e07b72", "#9583cf"][i % 4], ["--dx" as string]: `${Math.cos(a) * 22}px`, ["--dy" as string]: `${Math.sin(a) * 22}px` }}
          />
        );
      })}
    </span>
  );
}

function TaskRow({ t }: { t: Task }) {
  const { openCreate, toast, me } = useApp();
  const [popping, setPopping] = useState(false);
  const done = Boolean(t.completedAt);
  const due = dueLabel(t.dueDate);

  async function toggle() {
    navigator.vibrate?.(12);
    if (!done) {
      setPopping(true);
      setTimeout(() => setPopping(false), 650);
    }
    try {
      await optimistic<Task[]>(
        "/api/tasks",
        (cur) =>
          cur.map((x) => {
            if (x.id !== t.id) return x;
            if (done) return { ...x, completedAt: null };
            if (x.recurrence === "NONE") return { ...x, completedAt: new Date().toISOString(), completedById: me.user.id };
            return { ...x, dueDate: nextOccurrence(x.dueDate ?? dayKey(new Date()), x.recurrence), lastCompletion: { userId: me.user.id, createdAt: new Date().toISOString(), dueDate: x.dueDate } };
          }),
        () => (done ? api(`/api/tasks/${t.id}`, { method: "PATCH", json: { completed: false } }) : api(`/api/tasks/${t.id}/complete`, { method: "POST" })),
      );
      if (!done && t.points) {
        toast(`+${t.points} ⭐ nice work!`);
        refresh("/api/rewards");
      }
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  return (
    <li className={`flex items-center gap-3 rounded-2xl bg-paper px-3 py-2.5 shadow-[var(--shadow-card)] transition ${done ? "opacity-60" : ""}`}>
      <button onClick={toggle} aria-label={done ? `Mark ${t.title} not done` : `Complete ${t.title}`} className="relative grid h-11 w-11 shrink-0 place-items-center">
        <span className={`grid h-7 w-7 place-items-center rounded-full border-2 transition ${done ? "border-brand bg-brand text-white" : "border-ink-faint/60"} ${popping ? "animate-pop border-brand bg-brand text-white" : ""}`}>
          {(done || popping) && (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.2 4.2L19 7" />
            </svg>
          )}
        </span>
        {popping && <Burst />}
      </button>
      <button onClick={() => openCreate("task", { task: t })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="text-xl">{t.emoji ?? "✅"}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-medium ${done ? "line-through" : ""}`}>{t.title}</span>
          <span className="flex items-center gap-2 text-xs">
            {due && !done && <span className={`font-semibold ${due.cls}`}>{due.text}</span>}
            {t.recurrence !== "NONE" && (
              <span className="flex items-center gap-0.5 text-ink-faint">
                <IRepeat className="h-3 w-3" /> {REC[t.recurrence]}
              </span>
            )}
            {t.points > 0 && (
              <span className="flex items-center gap-0.5 font-semibold text-butter-ink">
                <IStar className="h-3 w-3" /> {t.points}
              </span>
            )}
          </span>
        </span>
        <AvatarStack ids={t.assigneeIds} size={22} />
      </button>
    </li>
  );
}

export default function TasksPage() {
  const { visible, me } = useApp();
  const { data = [], isLoading } = useSWR<Task[]>("/api/tasks");
  const { data: rewards } = useSWR<RewardsData>("/api/rewards");
  const [showDone, setShowDone] = useState(false);
  const today = dayKey(new Date());
  const weekOut = dayKey(addDays(new Date(), 7));
  const tasks = data.filter((t) => visible(t.assigneeIds));
  const open = tasks.filter((t) => !t.completedAt);
  const groups = [
    { title: "Today", items: open.filter((t) => t.dueDate && t.dueDate <= today) },
    { title: "This week", items: open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= weekOut) },
    { title: "Later", items: open.filter((t) => t.dueDate && t.dueDate > weekOut) },
    { title: "Anytime", items: open.filter((t) => !t.dueDate) },
  ];
  const done = tasks.filter((t) => t.completedAt);
  const myStars = rewards?.balances[me.user.id]?.balance ?? 0;

  return (
    <div className="space-y-5 px-3 pt-3">
      <Link href="/more/rewards" className="card flex items-center gap-3 bg-gradient-to-r from-butter-soft to-peach-soft p-4">
        <span className="text-3xl">⭐</span>
        <span className="flex-1">
          <span className="block font-display text-lg font-semibold">{myStars} star{myStars === 1 ? "" : "s"}</span>
          <span className="text-sm text-ink-soft">Finish chores to earn rewards like picking date night</span>
        </span>
        <IChevR className="h-5 w-5 text-ink-faint" />
      </Link>
      {isLoading && !data.length && <div className="h-40 animate-pulse rounded-2xl bg-paper/70" />}
      {!isLoading && !open.length && (
        <div className="py-10 text-center text-ink-soft">
          <p className="text-4xl">🎉</p>
          <p className="mt-2 font-medium">Everything&apos;s done!</p>
        </div>
      )}
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-ink-faint">{g.title} · {g.items.length}</h2>
          <ul className="space-y-2">{g.items.map((t) => <TaskRow key={t.id} t={t} />)}</ul>
        </section>
      ))}
      {done.length > 0 && (
        <section>
          <button onClick={() => setShowDone((s) => !s)} className="mb-2 min-h-10 px-1 text-xs font-bold uppercase tracking-wider text-ink-faint">
            {showDone ? "Hide" : "Show"} completed · {done.length}
          </button>
          {showDone && <ul className="space-y-2">{done.map((t) => <TaskRow key={t.id} t={t} />)}</ul>}
        </section>
      )}
    </div>
  );
}
