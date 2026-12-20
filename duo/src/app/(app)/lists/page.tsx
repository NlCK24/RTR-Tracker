"use client";

import useSWR from "swr";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import type { List, ListItem } from "@/lib/client/types";
import { useApp } from "@/components/AppProvider";
import { Avatar } from "@/components/Members";
import { BottomSheet } from "@/components/BottomSheet";
import { IPlus, ITrash } from "@/components/Icons";
import { api, uid } from "@/lib/client/api";
import { optimistic, refresh } from "@/lib/client/mutate";

const KEY = "/api/lists";

function Item({ item }: { item: ListItem }) {
  const { toast, me } = useApp();
  const toggle = () => {
    navigator.vibrate?.(8);
    optimistic<List[]>(
      KEY,
      (cur) => cur.map((l) => ({ ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked, checkedById: !i.checked ? me.user.id : null } : i)) })),
      () => api(`/api/items/${item.id}`, { method: "PATCH", json: { checked: !item.checked } }),
    ).catch((e) => toast(e.message, "err"));
  };
  const remove = () =>
    optimistic<List[]>(KEY, (cur) => cur.map((l) => ({ ...l, items: l.items.filter((i) => i.id !== item.id) })), () => api(`/api/items/${item.id}`, { method: "DELETE" })).catch((e) =>
      toast(e.message, "err"),
    );

  // Swipe left to delete.
  const [dx, setDx] = useState(0);
  const x0 = useRef<number | null>(null);
  return (
    <li className="relative overflow-hidden rounded-xl">
      {dx < 0 && (
        <div className="absolute inset-y-0 right-0 flex w-24 items-center justify-center bg-rose-500 text-white">
          <ITrash className="h-5 w-5" />
        </div>
      )}
      <div
        className="relative flex min-h-12 items-center gap-3 bg-paper px-2 transition-transform"
        style={{ transform: `translateX(${dx}px)`, transitionDuration: dx === 0 ? "200ms" : "0ms" }}
        onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
        onTouchMove={(e) => x0.current != null && setDx(Math.min(0, Math.max(-90, e.touches[0].clientX - x0.current)))}
        onTouchEnd={() => {
          if (dx < -70) remove();
          setDx(0);
          x0.current = null;
        }}
      >
        <button onClick={toggle} className="grid h-11 w-11 shrink-0 place-items-center" aria-label={item.checked ? `Uncheck ${item.text}` : `Check ${item.text}`}>
          <span className={`grid h-6 w-6 place-items-center rounded-md border-2 transition ${item.checked ? "border-brand bg-brand text-white" : "border-ink-faint/60"}`}>
            {item.checked && (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3}>
                <path d="M5 12.5l4.2 4.2L19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        </button>
        <span className={`flex-1 py-2 text-[15px] ${item.checked ? "text-ink-faint line-through" : ""}`} onClick={toggle}>
          {item.text}
          {item.quantity && <span className="ml-1 text-ink-faint">× {item.quantity}</span>}
          {item.sourceMealId && !item.checked && <span className="ml-1.5 text-xs">🍽️</span>}
        </span>
        {item.checked && item.checkedById && <Avatar id={item.checkedById} size={20} />}
      </div>
    </li>
  );
}

function ListsInner() {
  const { toast } = useApp();
  const params = useSearchParams();
  const { data: lists = [], isLoading } = useSWR<List[]>(KEY, { refreshInterval: 0 });
  const [active, setActive] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [newList, setNewList] = useState(false);
  const [nl, setNl] = useState({ name: "", emoji: "📝", kind: "OTHER" as List["kind"] });

  useEffect(() => {
    const want = params.get("list") ?? localStorage.getItem("duo:lastList");
    if (lists.length && (!active || !lists.some((l) => l.id === active))) setActive(lists.find((l) => l.id === want)?.id ?? lists[0].id);
  }, [lists, active, params]);
  const list = lists.find((l) => l.id === active);
  const open = list?.items.filter((i) => !i.checked) ?? [];
  const done = list?.items.filter((i) => i.checked) ?? [];

  function pick(id: string) {
    setActive(id);
    localStorage.setItem("duo:lastList", id);
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!list) return;
    const texts = text.split(",").map((s) => s.trim()).filter(Boolean);
    if (!texts.length) return;
    setText("");
    const rows = texts.map((t) => ({ id: uid().replace("tmp_", "c"), text: t }));
    await optimistic<List[]>(
      KEY,
      (cur) => cur.map((l) => (l.id === list.id ? { ...l, items: [...l.items, ...rows.map((r) => ({ ...r, listId: list.id, quantity: null, checked: false, checkedById: null, sourceMealId: null }))] } : l)),
      () => Promise.all(rows.map((r) => api(`/api/lists/${list.id}/items`, { method: "POST", json: r }))),
    ).catch((e) => toast(e.message, "err"));
  }

  async function clearChecked() {
    if (!list) return;
    await optimistic<List[]>(KEY, (cur) => cur.map((l) => (l.id === list.id ? { ...l, items: l.items.filter((i) => !i.checked) } : l)), () => api(`/api/lists/${list.id}?checked=1`, { method: "DELETE" }));
  }

  async function createList() {
    if (!nl.name.trim()) return;
    const l = await api<List>(KEY, { method: "POST", json: nl });
    await refresh(KEY);
    pick(l.id);
    setNewList(false);
    setNl({ name: "", emoji: "📝", kind: "OTHER" });
  }

  async function deleteList() {
    if (!list || !confirm(`Delete “${list.name}” and all its items?`)) return;
    await api(`/api/lists/${list.id}`, { method: "DELETE" });
    setActive(null);
    refresh(KEY);
  }

  return (
    <div className="pt-3">
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-1">
        {lists.map((l) => {
          const n = l.items.filter((i) => !i.checked).length;
          return (
            <button key={l.id} onClick={() => pick(l.id)} className={`flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-sm font-semibold transition ${active === l.id ? "bg-sel text-on-sel" : "bg-paper text-ink shadow-[var(--shadow-card)]"}`}>
              <span className="text-base">{l.emoji}</span>
              {l.name}
              {n > 0 && <span className={`rounded-full px-1.5 text-xs ${active === l.id ? "bg-paper/20" : "bg-canvas"}`}>{n}</span>}
            </button>
          );
        })}
        <button onClick={() => setNewList(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-ink-soft shadow-[var(--shadow-card)]" aria-label="New list">
          <IPlus className="h-5 w-5" />
        </button>
      </div>

      {isLoading && !lists.length && <div className="mx-3 mt-3 h-64 animate-pulse rounded-2xl bg-paper/70" />}

      {list && (
        <div className="card mx-3 mt-3 p-2">
          <form onSubmit={add} className="flex gap-2 p-1">
            <input className="field" placeholder={list.kind === "GROCERY" ? "Add groceries…" : "Add an item…"} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
            <button className="btn-primary w-12 shrink-0 px-0" aria-label="Add">
              <IPlus className="h-5 w-5" />
            </button>
          </form>
          {open.length === 0 && done.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-faint">This list is empty.</p>}
          <ul className="divide-y divide-line/70">{open.map((i) => <Item key={i.id} item={i} />)}</ul>
          {done.length > 0 && (
            <>
              <div className="mt-2 flex items-center justify-between px-3 pb-1 pt-3">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">In the cart · {done.length}</span>
                <button onClick={clearChecked} className="min-h-9 text-xs font-semibold text-brand-deep">Clear</button>
              </div>
              <ul className="divide-y divide-line/70">{done.map((i) => <Item key={i.id} item={i} />)}</ul>
            </>
          )}
        </div>
      )}
      {list && (
        <div className="mt-4 flex justify-center">
          <button onClick={deleteList} className="min-h-10 text-xs font-medium text-ink-faint">Delete this list</button>
        </div>
      )}
      <p className="mt-2 px-6 text-center text-xs text-ink-faint">Swipe an item left to delete. Check-offs sync live to both phones.</p>

      <BottomSheet open={newList} onClose={() => setNewList(false)} title="New list" footer={<button onClick={createList} className="btn-primary w-full">Create list</button>}>
        <div className="space-y-4">
          <div className="flex gap-2">
            <input className="field w-16 text-center text-xl" value={nl.emoji} onChange={(e) => setNl({ ...nl, emoji: e.target.value })} maxLength={4} aria-label="Emoji" />
            <input className="field" placeholder="List name" value={nl.name} onChange={(e) => setNl({ ...nl, name: e.target.value })} autoFocus />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["GROCERY", "TODO", "OTHER"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setNl({ ...nl, kind: k })} className={`min-h-11 rounded-xl text-sm font-semibold ${nl.kind === k ? "bg-sel text-on-sel" : "bg-canvas text-ink-soft"}`}>
                {k === "GROCERY" ? "🛒 Grocery" : k === "TODO" ? "📌 To-do" : "✨ Other"}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

export default function ListsPage() {
  return (
    <Suspense>
      <ListsInner />
    </Suspense>
  );
}
