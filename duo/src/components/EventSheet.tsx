"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { AssigneePicker } from "./Members";
import { useApp } from "./AppProvider";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import type { CalEvent } from "@/lib/client/types";
import { addDays, dayKey, utcDayKey, utcMidnight } from "@/lib/dates";
import { ITrash } from "./Icons";

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const combine = (day: string, time: string) => {
  const [y, m, d] = day.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(y, m - 1, d, h, mi);
};
const REPEATS = [
  { v: "", label: "Never" },
  { v: "FREQ=DAILY", label: "Daily" },
  { v: "FREQ=WEEKLY", label: "Weekly" },
  { v: "FREQ=WEEKLY;INTERVAL=2", label: "Every 2 weeks" },
  { v: "FREQ=MONTHLY", label: "Monthly" },
  { v: "FREQ=YEARLY", label: "Yearly" },
];

export type EventPreset = { event?: CalEvent; day?: string; hour?: number; title?: string; start?: string; end?: string; allDay?: boolean };

export function EventSheet({ open, preset, onClose }: { open: boolean; preset?: EventPreset; onClose: () => void }) {
  const { toast, me } = useApp();
  const existing = preset?.event;
  const readOnly = existing ? !existing.editable : false;
  const [f, setF] = useState(() => init());
  const [busy, setBusy] = useState(false);

  function init() {
    if (existing) {
      const s = new Date(existing.start);
      const e = new Date(existing.end);
      return {
        title: existing.title,
        allDay: existing.allDay,
        day: existing.allDay ? utcDayKey(existing.start) : dayKey(s),
        endDay: existing.allDay ? utcDayKey(new Date(e.getTime() - 864e5)) : dayKey(e),
        startT: hhmm(s),
        endT: hhmm(e),
        assigneeIds: existing.assigneeIds,
        location: existing.location ?? "",
        notes: existing.notes ?? "",
        rrule: existing.rrule ?? "",
      };
    }
    const s = preset?.start ? new Date(preset.start) : null;
    const e = preset?.end ? new Date(preset.end) : null;
    const now = new Date();
    const hour = preset?.hour ?? Math.min(22, now.getHours() + 1);
    const day = s ? dayKey(s) : preset?.day ?? dayKey(now);
    return {
      title: preset?.title ?? "",
      allDay: preset?.allDay ?? false,
      day,
      endDay: day,
      startT: s ? hhmm(s) : `${pad(hour)}:00`,
      endT: e ? hhmm(e) : `${pad(Math.min(23, hour + 1))}:00`,
      assigneeIds: [me.user.id],
      location: "",
      notes: "",
      rrule: "",
    };
  }
  useEffect(() => {
    if (open) setF(init());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!f.title.trim()) return toast("Give it a title", "err");
    let start: Date, end: Date;
    if (f.allDay) {
      start = utcMidnight(f.day);
      end = utcMidnight(dayKey(addDays(new Date(`${(f.endDay < f.day ? f.day : f.endDay)}T12:00:00`), 1)));
    } else {
      start = combine(f.day, f.startT);
      end = combine(f.day, f.endT);
      if (end <= start) end = new Date(start.getTime() + 60 * 60_000);
    }
    const body = {
      title: f.title.trim(),
      allDay: f.allDay,
      start,
      end,
      assigneeIds: f.assigneeIds,
      location: f.location || null,
      notes: f.notes || null,
      rrule: f.rrule || null,
    };
    setBusy(true);
    try {
      if (existing) await api(`/api/events/${existing.id}`, { method: "PATCH", json: readOnly ? { assigneeIds: f.assigneeIds } : body });
      else await api("/api/events", { method: "POST", json: body });
      await refresh("/api/events");
      toast(existing ? "Event updated" : "Event added 📅");
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing || !confirm(existing.rrule ? "Delete every occurrence of this event?" : "Delete this event?")) return;
    setBusy(true);
    try {
      await api(`/api/events/${existing.id}`, { method: "DELETE" });
      await refresh("/api/events");
      toast("Event deleted");
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={existing ? (readOnly ? "Synced event" : "Edit event") : "New event"}
      footer={
        <div className="flex gap-2">
          {existing && !readOnly && (
            <button onClick={remove} disabled={busy} className="btn-danger w-12 px-0" aria-label="Delete event">
              <ITrash className="h-5 w-5" />
            </button>
          )}
          <button onClick={save} disabled={busy} className="btn-primary flex-1">
            {existing ? "Save" : "Add to calendar"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {readOnly && (
          <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-ink-soft">
            From {existing?.source === "GOOGLE" ? "Google Calendar" : "an imported calendar"}. Edit details there — you can still change who it belongs to here.
          </p>
        )}
        <input className="field text-lg font-semibold" placeholder="What's happening?" value={f.title} onChange={(e) => set("title", e.target.value)} disabled={readOnly} autoFocus={!existing} />
        <div>
          <span className="label">Who</span>
          <AssigneePicker value={f.assigneeIds} onChange={(v) => set("assigneeIds", v)} />
        </div>
        <fieldset disabled={readOnly} className="space-y-4">
          <label className="flex min-h-11 items-center justify-between rounded-xl bg-canvas px-3.5">
            <span className="font-medium">All day</span>
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={f.allDay} onChange={(e) => set("allDay", e.target.checked)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={f.allDay ? "" : "col-span-2"}>
              <span className="label">{f.allDay ? "From" : "Date"}</span>
              <input type="date" className="field" value={f.day} onChange={(e) => set("day", e.target.value)} />
            </label>
            {f.allDay ? (
              <label>
                <span className="label">To</span>
                <input type="date" className="field" value={f.endDay} min={f.day} onChange={(e) => set("endDay", e.target.value)} />
              </label>
            ) : (
              <>
                <label>
                  <span className="label">Starts</span>
                  <input type="time" className="field" value={f.startT} onChange={(e) => set("startT", e.target.value)} />
                </label>
                <label>
                  <span className="label">Ends</span>
                  <input type="time" className="field" value={f.endT} onChange={(e) => set("endT", e.target.value)} />
                </label>
              </>
            )}
          </div>
          {(!existing || existing.source === "LOCAL") && (
            <label className="block">
              <span className="label">Repeat</span>
              <select className="field" value={f.rrule} onChange={(e) => set("rrule", e.target.value)}>
                {REPEATS.map((r) => (
                  <option key={r.v} value={r.v}>{r.label}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="label">Where</span>
            <input className="field" placeholder="Add a place" value={f.location} onChange={(e) => set("location", e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Notes</span>
            <textarea className="field min-h-20" placeholder="Anything to remember" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
        </fieldset>
      </div>
    </BottomSheet>
  );
}
