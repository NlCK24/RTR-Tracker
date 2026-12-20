"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { useApp } from "./AppProvider";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import type { Meal } from "@/lib/client/types";
import { dayKey } from "@/lib/dates";
import { ITrash, ICart, IX } from "./Icons";
import { Dot } from "./Members";

export function MealSheet({ open, preset, onClose }: { open: boolean; preset?: { meal?: Meal; date?: string; title?: string }; onClose: () => void }) {
  const { toast, members, me } = useApp();
  const m = preset?.meal;
  const init = () => ({
    title: m?.title ?? preset?.title ?? "",
    date: m?.date ?? preset?.date ?? dayKey(new Date()),
    slot: m?.slot ?? "DINNER",
    ingredients: m?.ingredients ?? [],
    cookId: m?.cookId ?? null,
    recipeUrl: m?.recipeUrl ?? "",
    notes: m?.notes ?? "",
  });
  const [f, setF] = useState(init);
  const [ing, setIng] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setF(init());
      setIng("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, m?.id]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const addIng = () => {
    const parts = ing.split(/,|\n/).map((s) => s.trim()).filter(Boolean);
    if (parts.length) set("ingredients", [...f.ingredients, ...parts]);
    setIng("");
  };

  async function save(thenGrocery = false) {
    if (!f.title.trim()) return toast("What's for dinner?", "err");
    const ingredients = ing.trim() ? [...f.ingredients, ...ing.split(",").map((s) => s.trim()).filter(Boolean)] : f.ingredients;
    setBusy(true);
    try {
      const body = { ...f, ingredients, title: f.title.trim(), recipeUrl: f.recipeUrl || null, notes: f.notes || null };
      const saved = m ? await api<Meal>(`/api/meals/${m.id}`, { method: "PATCH", json: body }) : await api<Meal>("/api/meals", { method: "POST", json: body });
      if (thenGrocery) {
        const r = await api<{ added: number }>(`/api/meals/${saved.id}/to-grocery`, { method: "POST" });
        toast(`🛒 ${r.added} item${r.added === 1 ? "" : "s"} sent to groceries`);
        refresh("/api/lists");
      } else toast(m ? "Meal updated" : "Meal planned 🍽️");
      await refresh("/api/meals");
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!m || !confirm("Remove this meal?")) return;
    await api(`/api/meals/${m.id}`, { method: "DELETE" });
    await refresh("/api/meals");
    onClose();
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={m ? "Edit meal" : "Plan a meal"}
      footer={
        <div className="flex gap-2">
          {m && (
            <button onClick={remove} className="btn-danger w-12 px-0" aria-label="Delete meal">
              <ITrash className="h-5 w-5" />
            </button>
          )}
          {(f.ingredients.length > 0 || ing.trim()) && (
            <button onClick={() => save(true)} disabled={busy} className="btn-ghost px-3" title="Save and send ingredients to grocery list">
              <ICart className="h-5 w-5" /> Save + list
            </button>
          )}
          <button onClick={() => save()} disabled={busy} className="btn-primary flex-1">Save</button>
        </div>
      }
    >
      <div className="space-y-4">
        <input className="field text-lg font-semibold" placeholder="e.g. Veggie tacos" value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus={!m} />
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Day</span>
            <input type="date" className="field" value={f.date} onChange={(e) => set("date", e.target.value)} />
          </label>
          <label>
            <span className="label">Meal</span>
            <select className="field" value={f.slot} onChange={(e) => set("slot", e.target.value as typeof f.slot)}>
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="DINNER">Dinner</option>
            </select>
          </label>
        </div>
        <div>
          <span className="label">Who's cooking</span>
          <div className="flex flex-wrap gap-2">
            {[{ id: null, name: "Together", color: "mint" }, ...members].map((p) => (
              <button key={p.id ?? "both"} type="button" onClick={() => set("cookId", p.id)} className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium ring-1 ${f.cookId === p.id ? "bg-sel text-on-sel ring-sel" : "bg-paper ring-line"}`}>
                <Dot c={p.color} /> {p.id === me.user.id ? "Me" : p.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Ingredients</span>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {f.ingredients.map((x, i) => (
              <span key={i} className="inline-flex items-center gap-1 rounded-full bg-canvas py-1 pl-3 pr-1 text-sm">
                {x}
                <button type="button" aria-label={`Remove ${x}`} onClick={() => set("ingredients", f.ingredients.filter((_, j) => j !== i))} className="grid h-6 w-6 place-items-center rounded-full text-ink-faint hover:bg-paper">
                  <IX className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input className="field" placeholder="Add ingredients (comma separated)" value={ing} onChange={(e) => setIng(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addIng())} />
            <button type="button" onClick={addIng} className="btn-ghost">Add</button>
          </div>
        </div>
        <label className="block">
          <span className="label">Recipe link</span>
          <input type="url" inputMode="url" className="field" placeholder="https://" value={f.recipeUrl} onChange={(e) => set("recipeUrl", e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Notes</span>
          <textarea className="field min-h-16" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        </label>
      </div>
    </BottomSheet>
  );
}
