"use client";

import useSWR from "swr";
import { useEffect, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { useApp } from "./AppProvider";
import { api, uid } from "@/lib/client/api";
import { optimistic } from "@/lib/client/mutate";
import type { List } from "@/lib/client/types";

/** Quick-add one or several items (comma/newline separated) to a list. */
export function ItemSheet({ open, preset, onClose }: { open: boolean; preset?: { listId?: string; text?: string }; onClose: () => void }) {
  const { toast } = useApp();
  const { data: lists } = useSWR<List[]>(open ? "/api/lists" : null);
  const [listId, setListId] = useState<string>("");
  const [text, setText] = useState("");
  useEffect(() => {
    if (!open) return;
    setText(preset?.text ?? "");
    const saved = localStorage.getItem("duo:lastList");
    setListId(preset?.listId ?? saved ?? "");
  }, [open, preset?.listId, preset?.text]);
  useEffect(() => {
    if (lists?.length && !lists.some((l) => l.id === listId)) setListId(lists[0].id);
  }, [lists, listId]);

  async function add() {
    const texts = text.split(/,|\n/).map((s) => s.trim()).filter(Boolean);
    if (!texts.length || !listId) return;
    localStorage.setItem("duo:lastList", listId);
    const rows = texts.map((t) => ({ id: uid().replace("tmp_", "c"), text: t }));
    setText("");
    onClose();
    try {
      await optimistic<List[]>(
        "/api/lists",
        (cur) => cur.map((l) => (l.id === listId ? { ...l, items: [...rows.map((r) => ({ ...r, listId, quantity: null, checked: false, checkedById: null, sourceMealId: null })), ...l.items] } : l)),
        () => Promise.all(rows.map((r) => api(`/api/lists/${listId}/items`, { method: "POST", json: r }))),
      );
      toast(`Added ${rows.length} item${rows.length > 1 ? "s" : ""}`);
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Add to list" footer={<button onClick={add} className="btn-primary w-full">Add</button>}>
      <div className="space-y-4">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {lists?.map((l) => (
            <button key={l.id} onClick={() => setListId(l.id)} className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ring-1 ${listId === l.id ? "bg-sel text-on-sel ring-sel" : "bg-paper ring-line"}`}>
              <span>{l.emoji}</span> {l.name}
            </button>
          ))}
        </div>
        <textarea
          className="field min-h-24"
          placeholder="Milk, eggs, bread…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), add())}
          autoFocus
        />
        <p className="text-xs text-ink-faint">Tip: separate items with commas to add several at once.</p>
      </div>
    </BottomSheet>
  );
}
