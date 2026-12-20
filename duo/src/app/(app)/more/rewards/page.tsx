"use client";

import useSWR from "swr";
import { useState } from "react";
import type { RewardsData } from "@/lib/client/types";
import { useApp } from "@/components/AppProvider";
import { Avatar } from "@/components/Members";
import { BottomSheet } from "@/components/BottomSheet";
import { IPlus, IStar, ITrash } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import { color } from "@/lib/colors";

export default function RewardsPage() {
  const { me, members, toast } = useApp();
  const { data } = useSWR<RewardsData>("/api/rewards");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ title: "", emoji: "🎁", cost: 10 });
  const mine = data?.balances[me.user.id]?.balance ?? 0;

  async function redeem(id: string, title: string) {
    if (!confirm(`Redeem “${title}”?`)) return;
    try {
      await api(`/api/rewards/${id}/redeem`, { method: "POST" });
      navigator.vibrate?.([10, 40, 10]);
      toast("Redeemed! 🎉");
      refresh("/api/rewards");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  return (
    <div className="space-y-5 px-3 pt-3">
      <div className="grid grid-cols-2 gap-3">
        {members.map((m) => {
          const b = data?.balances[m.id];
          return (
            <div key={m.id} className="card p-4" style={{ background: `linear-gradient(135deg, ${color(m.color).bg}, white)` }}>
              <div className="flex items-center gap-2">
                <Avatar id={m.id} size={26} />
                <span className="font-semibold">{m.id === me.user.id ? "You" : m.name}</span>
              </div>
              <p className="mt-2 flex items-center gap-1 font-display text-3xl font-semibold">
                <IStar className="h-6 w-6 text-[#e3b93b]" /> {b?.balance ?? 0}
              </p>
              <p className="text-xs text-ink-soft">{b?.earned ?? 0} earned all-time</p>
            </div>
          );
        })}
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-faint">Rewards</h2>
          <button onClick={() => setAdding(true)} className="flex min-h-9 items-center gap-1 text-sm font-semibold text-brand-deep">
            <IPlus className="h-4 w-4" /> New
          </button>
        </div>
        <ul className="space-y-2">
          {data?.rewards.map((r) => {
            const can = mine >= r.cost;
            return (
              <li key={r.id} className="card flex items-center gap-3 p-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-canvas text-2xl">{r.emoji}</span>
                <div className="flex-1">
                  <p className="font-semibold">{r.title}</p>
                  <p className="flex items-center gap-1 text-sm text-[#b8901c]">
                    <IStar className="h-3.5 w-3.5" /> {r.cost}
                  </p>
                </div>
                <button onClick={() => redeem(r.id, r.title)} disabled={!can} className={`btn min-h-10 text-sm ${can ? "bg-[#e3b93b] text-white" : "bg-canvas text-ink-faint"}`}>
                  {can ? "Redeem" : `${r.cost - mine} to go`}
                </button>
                <button
                  onClick={async () => {
                    if (confirm("Delete this reward?")) {
                      await api(`/api/rewards/${r.id}`, { method: "DELETE" });
                      refresh("/api/rewards");
                    }
                  }}
                  className="grid h-10 w-8 place-items-center text-ink-faint"
                  aria-label="Delete reward"
                >
                  <ITrash className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {!!data?.recent.length && (
        <section>
          <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-ink-faint">Recently redeemed</h2>
          <ul className="card divide-y divide-line">
            {data.recent.map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-3 text-sm">
                <Avatar id={r.userId} size={24} />
                <span className="flex-1">
                  {r.emoji} {r.title}
                </span>
                <span className="text-ink-faint">{new Date(r.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <BottomSheet
        open={adding}
        onClose={() => setAdding(false)}
        title="New reward"
        footer={
          <button
            className="btn-primary w-full"
            onClick={async () => {
              if (!f.title.trim()) return;
              await api("/api/rewards", { method: "POST", json: f });
              refresh("/api/rewards");
              setAdding(false);
              setF({ title: "", emoji: "🎁", cost: 10 });
            }}
          >
            Add reward
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <input className="field w-16 text-center text-xl" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} maxLength={4} aria-label="Emoji" />
            <input className="field" placeholder="e.g. Pick the restaurant" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus />
          </div>
          <label className="block">
            <span className="label">Cost in stars</span>
            <input type="number" inputMode="numeric" min={1} className="field" value={f.cost} onChange={(e) => setF({ ...f, cost: Number(e.target.value) || 1 })} />
          </label>
        </div>
      </BottomSheet>
    </div>
  );
}
