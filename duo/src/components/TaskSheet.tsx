"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { AssigneePicker } from "./Members";
import { useApp } from "./AppProvider";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import type { Task } from "@/lib/client/types";
import { ITrash, IStar } from "./Icons";

const EMOJI = ["✅", "🧹", "🧺", "🍽️", "🪴", "🐶", "♻️", "🛒", "💡", "💐", "✈️", "🛏️"];

export function TaskSheet({ open, preset, onClose }: { open: boolean; preset?: { task?: Task; title?: string; dueDate?: string }; onClose: () => void }) {
  const { toast, me } = useApp();
  const t = preset?.task;
  const init = () => ({
    title: t?.title ?? preset?.title ?? "",
    emoji: t?.emoji ?? "✅",
    assigneeIds: t?.assigneeIds ?? [me.user.id],
    dueDate: t?.dueDate ?? preset?.dueDate ?? "",
    recurrence: t?.recurrence ?? "NONE",
    points: t?.points ?? 1,
    notes: t?.notes ?? "",
  });
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setF(init());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, t?.id]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!f.title.trim()) return toast("What needs doing?", "err");
    setBusy(true);
    const body = { ...f, title: f.title.trim(), dueDate: f.dueDate || null, notes: f.notes || null };
    try {
      if (t) await api(`/api/tasks/${t.id}`, { method: "PATCH", json: body });
      else await api("/api/tasks", { method: "POST", json: body });
      await refresh("/api/tasks");
      toast(t ? "Task updated" : "Task added ✅");
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!t || !confirm("Delete this task?")) return;
    await api(`/api/tasks/${t.id}`, { method: "DELETE" });
    await refresh("/api/tasks");
    onClose();
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t ? "Edit task" : "New task"}
      footer={
        <div className="flex gap-2">
          {t && (
            <button onClick={remove} className="btn-danger w-12 px-0" aria-label="Delete task">
              <ITrash className="h-5 w-5" />
            </button>
          )}
          <button onClick={save} disabled={busy} className="btn-primary flex-1">{t ? "Save" : "Add task"}</button>
        </div>
      }
    >
      <div className="space-y-4">
        <input className="field text-lg font-semibold" placeholder="e.g. Take out recycling" value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus={!t} />
        <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
          {EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => set("emoji", e)} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl ${f.emoji === e ? "bg-brand-soft ring-2 ring-brand" : "bg-canvas"}`}>
              {e}
            </button>
          ))}
        </div>
        <div>
          <span className="label">Assigned to</span>
          <AssigneePicker value={f.assigneeIds} onChange={(v) => set("assigneeIds", v)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Due</span>
            <input type="date" className="field" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </label>
          <label>
            <span className="label">Repeats</span>
            <select className="field" value={f.recurrence} onChange={(e) => set("recurrence", e.target.value as typeof f.recurrence)}>
              <option value="NONE">Once</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </label>
        </div>
        <div>
          <span className="label">Reward stars</span>
          <div className="flex gap-2">
            {[0, 1, 2, 3, 5, 10].map((p) => (
              <button key={p} type="button" onClick={() => set("points", p)} className={`flex h-11 flex-1 items-center justify-center gap-1 rounded-xl text-sm font-semibold ${f.points === p ? "bg-butter-soft text-[var(--pal-butter-text)] ring-2 ring-butter" : "bg-canvas text-ink-soft"}`}>
                {p > 0 && <IStar className="h-4 w-4" />}
                {p || "None"}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Notes</span>
          <textarea className="field min-h-20" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        </label>
      </div>
    </BottomSheet>
  );
}
