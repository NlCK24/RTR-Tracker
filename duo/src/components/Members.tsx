"use client";

import { color } from "@/lib/colors";
import { useApp } from "./AppProvider";

export function Dot({ c, className = "h-2.5 w-2.5" }: { c: string; className?: string }) {
  return <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: color(c).dot }} />;
}

export function Avatar({ id, size = 22 }: { id: string; size?: number }) {
  const { member } = useApp();
  const m = member(id);
  if (!m) return null;
  const c = color(m.color);
  return (
    <span
      title={m.name}
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold ring-2 ring-paper"
      style={{ width: size, height: size, background: c.dot, color: "white", fontSize: size * 0.45 }}
    >
      {m.name[0]?.toUpperCase()}
    </span>
  );
}

export function AvatarStack({ ids, size = 20 }: { ids: string[]; size?: number }) {
  const { members } = useApp();
  const list = ids.length ? ids : members.map((m) => m.id);
  return (
    <span className="inline-flex -space-x-1.5">
      {list.map((id) => (
        <Avatar key={id} id={id} size={size} />
      ))}
    </span>
  );
}

/** Pills to choose who something belongs to. Empty selection = Both. */
export function AssigneePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { members, me } = useApp();
  const opts = [{ id: "__both", label: "Both", c: "mint" }, ...members.map((m) => ({ id: m.id, label: m.id === me.user.id ? `Me (${m.name})` : m.name, c: m.color }))];
  const selected = (id: string) => (id === "__both" ? value.length === 0 : value.length === 1 && value[0] === id);
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => (
        <button
          type="button"
          key={o.id}
          onClick={() => onChange(o.id === "__both" ? [] : [o.id])}
          className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium ring-1 transition ${selected(o.id) ? "bg-sel text-on-sel ring-sel" : "bg-paper text-ink ring-line"}`}
        >
          <Dot c={o.c} />
          {o.label}
        </button>
      ))}
    </div>
  );
}
